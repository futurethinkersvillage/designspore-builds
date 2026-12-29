# Wells Gray Resort — website & booking platform

Next.js app for wellsgrayresort.ca: the marketing site plus an in-house booking platform
replacing Checkfront.

**Staging:** https://wellsgrayresort.designspore.co
**Branch:** `demo-wellsgrayresort` · **Coolify app:** `g477ovp8ozo9dn2hk9wdl968`

> Full project context, plans and operational runbook live outside this repo, in
> `Wells Gray Resort/platform/HANDOFF.md`. Start there.

---

## Quick start

```bash
npm install
npm test          # engine, booking and payment tests
npm run verify    # live prices, sites and extras against the resort's booking system (read-only)
npm run dev
```

Prices and availability come from Checkfront (read-only, `GET` only, 60 s cache). Put the keys in
`.env.local` (gitignored). Without them the booking pages show a "we cannot check" message with the
phone number; they never guess.

| Variable | Use |
|---|---|
| `CHECKFRONT_KEY`, `CHECKFRONT_SECRET` | Live prices and availability |
| `RESEND_API_KEY` | Contact, event and waitlist forms |
| `INQUIRY_TO` | Where the forms go. Default `contact@wellsgrayresort.ca`. **Set a test address locally.** |
| `INQUIRY_FROM` | Sender. Default `noreply@portal.place` |
| `SITE_LIVE=1` | Lets search engines index the site. Leave unset on staging. |
| `DATABASE_URL` | Our own reservations and payments. Used only when payments are on |
| `PAYMENTS` | `test` or `live`. Unset means off: the review page hands off to Checkfront |
| `STRIPE_SECRET_KEY` | Must match the mode (`sk_test_` or `sk_live_`), or payments stay off |
| `SITE_URL` | The public address, for the links back from Stripe |
| `STRIPE_WEBHOOK_SECRET` | Optional. Confirms a guest who pays and closes the window at once |
| `MAIL_ALL_TO` | Local tests only: sends every guest mail to this address |
| `ASSISTANT_KEY` | Key for the Claude API. Turns on "Ask a question" on the guest guide. Without it, the box is not there |
| `ASSISTANT_DAILY_MAX` | Questions per day, for all visitors together. Default 300 |

### Payments on this site

`lib/booking/reserve.ts` holds the site, opens Stripe's payment page, and confirms the stay.
Card numbers never reach this server. A hold lasts 41 minutes, and the payment page closes after 31.

**Close online sales in Checkfront before you set `PAYMENTS=live`.** Checkfront does not know about
stays sold here, so both systems could sell the same site.

Try it with no accounts and no real data (three terminals, after `npm run build`):

```bash
node scripts/test-db.mjs 5439
node scripts/fake-stripe.mjs 4242
PAYMENTS=test STRIPE_SECRET_KEY=sk_test_local STRIPE_API_BASE=http://localhost:4242 \
  SITE_URL=http://localhost:3000 DATABASE_URL=postgres://postgres@127.0.0.1:5439/postgres \
  DATABASE_POOL=1 MAIL_ALL_TO=delivered@resend.dev npm start
```

---

## Layout

| Path | What |
|---|---|
| `app/book/**` | Booking journey: stays → site → extras → review → payment (Stripe when on, Checkfront when off) |
| `app/booking/[token]/` | The guest's reservation page and balance payment |
| `lib/booking/reserve.ts`, `lib/pay/stripe.ts` | Holds, payments, confirmation |
| `app/api/availability/` | Availability API (live from Checkfront) |
| `app/member/`, `app/membership/`, `lib/members/` | Guest accounts, memberships, free nights and credits |
| `app/guide/`, `app/arrive/`, `lib/guest/` | Guest guide, find my site, "I am here", requests. `public/sw.js` keeps these pages on the phone |
| `lib/calendar.ts`, `app/api/calendar/` | iCal sync with other booking sites |
| `lib/track.ts`, `app/api/t/`, `lib/admin/visitors.ts` | Visitor statistics on our own server |
| `lib/jobs.ts`, `instrumentation.ts` | Jobs every 5 minutes: holds, arrival mail, calendars, old statistics |
| `lib/assistant.ts` | Answers questions from the facts of the resort only |
| `components/booking/**` | Search, date bar, site map, stay picker, extras |
| `lib/booking/**` | Live data, season, prices, rig fit, trip links |
| `lib/engine/**` | **Pure** engine — pricing, availability, ledger, money. No I/O. |
| `lib/repo/inventory.ts` | Database read side |
| `lib/db.ts` | Connection pool + transaction helper |
| `db/migrations/*.sql` | Schema |
| `db/verify_constraints.sql` | Proves the database guarantees actually fire |
| `public/booking/` | Aerial map and site polygons |

`public/booking/` is **generated**, not hand-edited. The Python tooling that produces it lives
in `platform/export/`.

---

## Design rules worth knowing before you change anything

**`lib/engine/` is pure.** No database, no clock, no network. All the business judgement lives
there so it can be tested exhaustively; the repo layer only fetches rows. Keep it that way.

**Money is integer cents.** Never floats.

**Date ranges are half-open `[arrives, departs)`.** A stay ending on the 16th does not block a
16th arrival. Turnover days are bookable. `npm run verify` guards this.

**Credits are a tender, not a discount** — applied after tax, because a credit pays for a
taxable supply rather than reducing its price.

**Two invariants are enforced by Postgres, not by application code:**
double-booking is rejected by a GiST exclusion constraint on a generated `DATERANGE`, and the
credit ledger is append-only with transactions that must net to zero per denomination. Don't
work around them — if something is fighting a constraint, the model is wrong.

**Everything in `public/` is served to the internet.** Never put per-guest data there.

---

## The resort desk (`/admin`)

Staff see who arrives, stays and leaves (from Checkfront, read only, and from this site). They check
guests in, move them, record payments, cancel and refund, and close spots. New bookings and closed
spots show only when payments are on, because Checkfront does not know about them.

There are no passwords. Staff type their email and get a link that works once, for 15 minutes. It needs
`SITE_URL` and `RESEND_API_KEY`. Only people in the `staff` table get a link:

```sql
INSERT INTO staff (email, name, role) VALUES ('name@example.com', 'Name', 'manager');
UPDATE staff SET active = FALSE WHERE email = 'name@example.com';  -- signs them out at once
```

`front_desk` can do everything except refunds. `manager` and `owner` can refund.
Code: `lib/admin/`, `app/admin/`.

---

## Leaving Checkfront

`/admin/switch` copies every stay from today on, and changes the source of prices and free spots to our
own database, in one transaction. It never writes to Checkfront. An owner must do it, and payments must
be on. Do these in this order:

1. Turn off online sales in Checkfront.
2. Set `PAYMENTS=live` with the live Stripe key and the webhook.
3. Open `/admin/switch`, read the list, and copy.

Calendar sync with other booking sites starts only after this, because before it we do not know all stays.

## Guest services

- `/guide`: notices and texts that the desk edits in `/admin/notices`.
- `/arrive`: a guest types the code and the last name, and sees the site on the map. It also finds stays
  that are still in Checkfront. Attempts are limited.
- The three guest pages (`/guide`, `/arrive`, `/booking/<code>`) are saved on the phone, so they open
  without signal. When you change `public/sw.js`, change the number in `CACHE` too.
- The arrival mail goes out one or two days before a stay, once. It needs payments on.

## Visitor statistics

`/admin/visitors`. No outside service. We store no IP address and nothing that a guest typed. Staff and
bots are not counted, and "do not track" is respected. Rows are deleted after 14 months.

---

## Database

Not internet-exposed. Local development needs an SSH tunnel to the container IP (the container
*name* does not resolve from the docker host) — see `platform/HANDOFF.md` §5 for the exact
commands. Then set `DATABASE_URL` in `.env.local` (gitignored).

Schema changes go in `db/migrations/` and are applied by piping to `psql`. Re-run
`db/verify_constraints.sql` afterwards.

---

## Deploying

```bash
npm run build     # always build locally first — a TS error kills the Coolify build quietly
git push origin demo-wellsgrayresort
curl -X POST "http://5.161.236.48:8000/api/v1/deploy?uuid=g477ovp8ozo9dn2hk9wdl968&force=true" \
  -H "Authorization: Bearer COOLIFY_TOKEN"
```

Do **not** run `next build` while `npm run dev` is running — they share `.next` and it breaks.

---

## Scripts

| Command | Does |
|---|---|
| `npm test` | All tests: engine, booking, payment, desk, members, guest services |
| `npm run verify` | Live check: 11 prices, 37 sites, 9 extras |
| `npm run replay` | Engine arithmetic vs every historical Checkfront line item (needs the export) |
