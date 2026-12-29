import 'server-only'
import { note } from '@/lib/track'
import { randomBytes, randomInt } from 'crypto'
import { query, transaction } from '@/lib/db'
import { applyPercent, cents } from '@/lib/engine/money'
import { sendMail, staffInbox } from '@/lib/mail'
import { HOLD_MINUTES, closeSession, createSession, getSession, paymentsMode, siteUrl, type Session } from '@/lib/pay/stripe'
import { GST, type Category, type StayOption } from './catalog'
import { settleMembership } from '@/lib/members/buy'
import type { Member } from '@/lib/members/offer'
import { payWithCredits, spendNights, undoStay, type Q } from '@/lib/members/wallet'
import { LedgerError } from '@/lib/engine/ledger'
import { getStock } from './checkfront'
import { fits, siteLength } from './fit'
import type { Guest } from './guest'
import { siteMap } from './map-data'
import { addDays, longDate, resortToday } from './season'
import { priceStay, type Animals } from './trip'
import type { Trip } from './types'

/**
 * Turning a reviewed stay into a paid reservation.
 *
 *   hold (site blocked, unpaid) -> Stripe page -> settle() -> confirmed
 *                               \-> cancelled or timed out -> expired, site free
 *
 * settle() is the only place that records money. It runs from the return page,
 * the webhook and the sweep, in any order and any number of times.
 */
export const POLICY = 'Cancel 30 days or more before you arrive for a refund, less the card fee. After that, there is no refund.'

export const LATE = 'The office closes at 7 pm. If you arrive later, find your name and site number on the office door, and check in the next morning.'

export interface Choice {
  cat: Category; option: StayOption; site: number | null; trip: Trip; from: string; to: string
  nightly: number; animals: Animals; extras: { item: number; name: string; qty: number; price: number }[]
  /** Set when the guest is signed in. */
  member?: Member
}

export function amounts(c: Choice, today = resortToday()) {
  const p = priceStay({ slug: c.cat.slug, nightly: c.nightly, nights: c.trip.nights, guests: c.trip.guests, ...c.animals, extras: c.extras, percent: c.member?.percent, freeNights: c.member?.freeNights })
  const total = cents(p.total)
  const inFull = c.from < addDays(today, 30)
  // Credits pay the bill after tax. Stripe takes 50 cents or more, so never leave less than that.
  let credits = Math.min(c.member?.credits ?? 0, total)
  if (total - credits > 0 && total - credits < 50) credits = Math.max(0, total - 50)
  // Half of a few dollars is not worth a second payment.
  const rest = total - credits
  return { price: p, total, credits, inFull, due: inFull || rest <= 2000 ? rest : applyPercent(rest, 50) }
}

class Gone extends Error {}

const CODE_CHARS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
const newCode = (year: string, test: boolean) =>
  `${test ? 'TEST' : 'WGR'}-${year}-${Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('')}`

/** Site numbers to try, best first: the smallest one the RV fits, so long sites stay free. */
async function siteCandidates(c: Choice, lengthFt: number | null, open: (n: number) => boolean): Promise<string[]> {
  const map = await siteMap()
  const rows = c.cat.sites.map(n => {
    const m = map.sites.find(s => s.site_number === n)
    return { number: n, maxLengthFt: siteLength(n, m?.max_rv_length_ft ?? null), widthFt: m?.width_ft ?? null, free: open(n), nightly: null }
  })
  return rows
    .filter(s => (c.site ? s.number === c.site : true) && s.free && fits(s, { type: null, lengthFt, slideOuts: 'none' }).ok)
    // Without a request, a site of unknown length is not a safe guess for any RV.
    .filter(s => c.site || s.maxLengthFt !== null)
    .sort((a, b) => (a.maxLengthFt ?? 999) - (b.maxLengthFt ?? 999) || a.number - b.number)
    .map(s => String(s.number))
}

export interface Claim { id: string; label: string; code: string; token: string }

/**
 * Takes a spot for a guest and writes the reservation. An online guest gets a
 * timed hold; staff bookings by phone are confirmed at once.
 */
export async function claimSpot(c: Choice, guest: Guest, how: { by: 'web'; returnPath: string } | { by: 'phone'; staffId: string }): Promise<Claim | 'gone' | 'offline'> {
  const mode = paymentsMode()
  await releaseExpired()
  // Not from the cache: this is the last look before money changes hands.
  const live = await getStock(c.from, c.to, true)
  if (!live) return 'offline'
  if (live.item(c.option.item)?.status !== 'open') return 'gone'
  const numbered = c.cat.sites.length > 0
  const labels = numbered ? await siteCandidates(c, guest.lengthFt, n => live.site(n)?.status === 'open') : null
  if (labels?.length === 0) return 'gone'
  const left = numbered ? null : live.item(c.option.item)!.left

  const { price, total, credits, due } = amounts(c)
  const web = how.by === 'web'
  const token = randomBytes(24).toString('base64url')
  const code = newCode(c.from.slice(0, 4), mode !== 'live')
  const [first, ...rest] = guest.name.split(' ')

  try {
    return await transaction(async q => {
      await q('SELECT pg_advisory_xact_lock($1)', [700_000 + c.option.item])
      if (left !== null) {
        const [{ n }] = await q(`SELECT COUNT(*) AS n FROM reservation_units ru JOIN inventory_units u ON u.id = ru.unit_id
          WHERE ru.active AND u.product_item = $1 AND ru.stay && daterange($2::date, $3::date, '[)')`, [c.option.item, c.from, c.to])
        if (Number(n) >= left) throw new Gone()
      }
      // An address someone types is not proof of identity, so never overwrite the guest on file.
      // A signed-in guest proved who they are, whatever they typed on the form.
      const [g] = c.member ? await q(`UPDATE guests SET first_name = COALESCE(first_name, $2), last_name = COALESCE(last_name, $3), phone = COALESCE(phone, $4), updated_at = now() WHERE id = $1 RETURNING id`, [c.member.guestId, first, rest.join(' ') || null, guest.phone]) : await q(`INSERT INTO guests (email, phone, first_name, last_name) VALUES ($1, $2, $3, $4)
        ON CONFLICT (email) DO UPDATE SET updated_at = now() RETURNING id`, [guest.email || null, guest.phone, first, rest.join(' ') || null])
      const snapshot = {
        price, nightly: c.nightly, nights: c.trip.nights, item: c.option.item, stay: c.option.name, category: c.cat.slug,
        requestedSite: c.site, animals: c.animals, extras: c.extras, gst: GST, returnPath: web ? how.returnPath : null, member: c.member ? { membershipId: c.member.membershipId, percent: c.member.percent, freeNights: c.member.freeNights, credits } : null,
      }
      const [r] = await q(`INSERT INTO reservations
          (code, guest_id, status, channel, arrives_on, departs_on, adults, rig_type, rig_length_ft, site_locked, quote_snapshot,
           cancellation_policy, subtotal_cents, tax_cents, total_cents, deposit_due_cents, notes, held_until, access_token, contact)
        VALUES ($1, $2, $20, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, now() + make_interval(mins => $17::int), $18, $19) RETURNING id`,
        [code, g.id, mode === 'live' ? how.by : `${how.by}_test`, c.from, c.to, c.trip.guests, guest.rig || null, guest.lengthFt, c.site !== null,
          JSON.stringify(snapshot), JSON.stringify({ text: POLICY }), cents(price.subtotal), cents(price.gst), total, due, guest.notes || null,
          web ? HOLD_MINUTES : null, token, JSON.stringify({ name: guest.name, email: guest.email, phone: guest.phone }), web ? 'held' : 'confirmed'])
      if (!web) await q(`INSERT INTO audit_log (actor_staff, action, entity, entity_id) VALUES ($1, 'phone_booking', 'reservation', $2)`, [how.staffId, r.id])
      const units = await q(`SELECT u.id, u.label FROM inventory_units u
         WHERE u.active AND u.product_item = $1 AND ($2::text[] IS NULL OR u.label = ANY($2))
           AND NOT EXISTS (SELECT 1 FROM unit_blocks b WHERE b.unit_id = u.id AND b.stay && daterange($3::date, $4::date, '[)'))
         ORDER BY array_position($2::text[], u.label), length(u.label), u.label`, [c.option.item, labels, c.from, c.to])
      for (const u of units) {
        // The exclusion constraint decides. A taken spot returns no row, and we try the next.
        const ok = await q(`INSERT INTO reservation_units (reservation_id, unit_id, arrives_on, departs_on, subtotal_cents)
          VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING RETURNING id`, [r.id, u.id, c.from, c.to, cents(price.stay)])
        if (!ok.length) continue
        const ref = { id: String(r.id), guestId: String(g.id), code, from: c.from }
        await spendNights(q, ref, c.member?.freeNights ?? 0)
        if (credits > 0) await payWithCredits(q, ref, credits, ref.id)
        return { id: ref.id, label: String(u.label), code, token }
      }
      throw new Gone()
    })
  } catch (err) {
    if (err instanceof Gone) return 'gone'
    throw err
  }
}

export async function createHold(c: Choice, guest: Guest, returnPath: string): Promise<{ token: string; url: string } | 'gone' | 'offline'> {
  const claim = await claimSpot(c, guest, { by: 'web', returnPath })
  if (typeof claim === 'string') return claim
  const { id, label, code, token } = claim
  const { total, due } = amounts(c)
  if (due === 0) {
    // Credits and free nights cover all of it, so there is no payment page.
    await query(`UPDATE reservations SET status = 'confirmed', held_until = NULL, updated_at = now() WHERE id = $1 AND status = 'held'`, [id])
    await sendConfirmation(id)
    return { token, url: `${siteUrl()}/booking/${token}` }
  }

  try {
    const s = await createSession({
      ref: id, about: 'reservation', kind: 'deposit', cents: due, email: guest.email, key: `deposit:${id}`,
      title: `${due < total ? 'Deposit' : 'Payment'} for ${code}`,
      detail: `${c.option.name}${c.site ? `, site ${label}` : ''}, ${longDate(c.from)} to ${longDate(c.to)}`,
      successUrl: `${siteUrl()}/booking/${token}?paid={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${siteUrl()}/booking/release?t=${token}`,
    })
    if (!s.url) throw new Error('Stripe returned no payment page')
    await query('UPDATE reservations SET stripe_session_id = $2 WHERE id = $1', [id, s.id])
    await note('checkout', { reservation: id, cents: due })
    return { token, url: s.url }
  } catch (err) {
    await endUnpaid(id, 'expired')
    throw err
  }
}

/** Ends a stay that was not paid with money, and gives back the credits and free nights it used. */
async function endUnpaid(id: string, status: 'expired' | 'cancelled', from: string[] = ['held']): Promise<void> {
  await transaction(async q => {
    const [r] = await q(`UPDATE reservations SET status = $2, updated_at = now() WHERE id = $1 AND status = ANY($3) RETURNING guest_id, code, arrives_on::text AS a`, [id, status, from])
    if (r) await undoStay(q, { id, guestId: String(r.guest_id), code: String(r.code), from: String(r.a) })
  })
}

/** A stay that comes back to life uses its free nights again. The price counts on them. */
async function reuseNights(q: Q, id: string): Promise<void> {
  const [r] = await q(`SELECT guest_id, code, arrives_on::text AS a, COALESCE((quote_snapshot->'member'->>'freeNights')::int, 0) AS n FROM reservations WHERE id = $1`, [id])
  try { await spendNights(q, { id, guestId: String(r.guest_id), code: String(r.code), from: String(r.a) }, Number(r.n)) } catch (err) {
    if (!(err instanceof LedgerError)) throw err
    await q('UPDATE reservations SET needs_review = $2 WHERE id = $1', [id, `This price counts on ${r.n} free nights that the guest no longer has. Call the guest.`])
  }
}

/** Records a paid session once, and confirms the stay. Safe to call again. */
export async function settle(s: Session): Promise<void> {
  if (s.payment_status !== 'paid') return
  if (s.metadata?.membership_id) return settleMembership(s)
  const id = s.client_reference_id
  if (!id || s.metadata?.reservation_id !== id || s.currency !== 'cad') throw new Error(`session ${s.id} does not match a reservation`)

  await transaction(async q => {
    const [r] = await q('SELECT id, guest_id, status, deposit_due_cents FROM reservations WHERE id = $1 FOR UPDATE', [id])
    if (!r) throw new Error(`no reservation for session ${s.id}`)
    const added = await q(`INSERT INTO payments (reservation_id, guest_id, method, amount_cents, status, stripe_payment_intent, idempotency_key)
      VALUES ($1, $2, 'card', $3, 'succeeded', $4, $5) ON CONFLICT (idempotency_key) DO NOTHING RETURNING id`,
      [id, r.guest_id, s.amount_total, s.payment_intent, `stripe:${s.id}`])
    if (!added.length || !['held', 'expired', 'cancelled', 'no_show'].includes(String(r.status))) return
    if (r.status === 'held') {
      await q(`UPDATE reservations SET status = 'confirmed', held_until = NULL, updated_at = now() WHERE id = $1`, [id])
      return
    }
    // Paid after the hold ended. Take the spot back when it is still free.
    if (r.status === 'expired') {
      await q('SAVEPOINT revive')
      try {
        await q(`UPDATE reservations SET status = 'confirmed', held_until = NULL, updated_at = now() WHERE id = $1`, [id])
        await q('RELEASE SAVEPOINT revive')
        await reuseNights(q, id)
        return
      } catch { await q('ROLLBACK TO SAVEPOINT revive') }
    }
    await q('UPDATE reservations SET needs_review = $2 WHERE id = $1', [id, `Paid ${s.amount_total} cents while ${r.status}. The spot may be taken. Move the guest or refund.`])
  })
  await note('paid', { reservation: id, cents: s.amount_total })
  await sendConfirmation(id)
}

/** Ends an unpaid hold. Stripe's page is closed first, so nobody can pay for a freed site. */
async function endHold(h: { id: string; stripe_session_id: string | null }): Promise<'paid' | 'released'> {
  if (h.stripe_session_id) {
    const s = await closeSession(h.stripe_session_id)
    if (s.payment_status === 'paid') { await settle(s); return 'paid' }
    if (s.status === 'open') throw new Error('the payment page is still open')
  }
  await endUnpaid(h.id, 'expired')
  return 'released'
}

export async function releaseHold(token: string): Promise<{ result: 'paid' | 'released' | 'none'; returnPath: string }> {
  const [h] = await query<{ id: string; stripe_session_id: string | null; status: string; path: string | null }>(
    `SELECT id, stripe_session_id, status, quote_snapshot->>'returnPath' AS path FROM reservations WHERE access_token = $1`, [token])
  const path = h?.path ?? '/book'
  const returnPath = path.startsWith('/book') ? path : '/book'
  if (!h || h.status === 'expired') return { result: 'none', returnPath }
  if (h.status !== 'held') return { result: 'paid', returnPath }
  return { result: await endHold(h), returnPath }
}

export async function releaseExpired(): Promise<void> {
  if (paymentsMode() === 'live') {
    // Trial bookings must never block a real guest.
    const tests = await query<{ id: string }>(`SELECT id FROM reservations WHERE channel IN ('web_test', 'phone_test') AND status IN ('held','confirmed') LIMIT 50`)
    for (const t of tests) await endUnpaid(t.id, 'cancelled', ['held', 'confirmed'])
  }
  const old = await query<{ id: string; stripe_session_id: string | null }>(
    `SELECT id, stripe_session_id FROM reservations WHERE status = 'held' AND held_until < now() ORDER BY held_until LIMIT 20`)
  for (const h of old) {
    await endHold(h).catch(err => console.error(`[booking] hold ${h.id} stays: ${err instanceof Error ? err.message : err}`))
  }
}

export interface Booking {
  id: string; code: string; status: string; from: string; to: string; guests: number; total: number; paid: number
  balance: number; label: string; needsReview: boolean; contact: { name: string; email: string; phone: string }; notes: string | null
  rig: string | null; lengthFt: number | null; sessionId: string | null; balanceSessionId: string | null; test: boolean
  quote: { stay: string; category: string; requestedSite: number | null; nights: number; animals: Animals; extras: { name: string; qty: number }[]
    price?: { nightsOff?: number; memberOff?: number }; member?: { percent: number; freeNights: number; credits: number } | null }
}

export async function loadBooking(where: 'access_token' | 'id', value: string): Promise<Booking | null> {
  const [r] = await query<Record<string, unknown>>(`
    SELECT r.*, r.arrives_on::text AS a, r.departs_on::text AS d, u.label,
           COALESCE((SELECT SUM(amount_cents) FROM payments p WHERE p.reservation_id = r.id AND p.status = 'succeeded'), 0) AS paid
      FROM reservations r
      LEFT JOIN reservation_units ru ON ru.reservation_id = r.id
      LEFT JOIN inventory_units u ON u.id = ru.unit_id
     WHERE r.${where} = $1 LIMIT 1`, [value])
  if (!r) return null
  const total = Number(r.total_cents)
  const paid = Number(r.paid)
  return {
    id: String(r.id), code: String(r.code), status: String(r.status), from: String(r.a), to: String(r.d), guests: Number(r.adults),
    total, paid, balance: Math.max(0, total - paid), label: String(r.label ?? ''), needsReview: r.needs_review != null,
    contact: r.contact as Booking['contact'], notes: (r.notes as string) ?? null,
    rig: (r.rig_type as string) ?? null, lengthFt: r.rig_length_ft == null ? null : Number(r.rig_length_ft),
    sessionId: (r.stripe_session_id as string) ?? null, balanceSessionId: (r.balance_session_id as string) ?? null,
    test: String(r.channel).endsWith('_test'), quote: r.quote_snapshot as Booking['quote'],
  }
}

/** The guest's own page. Asks Stripe first, so it is right even when the webhook is late. */
export async function openBooking(token: string): Promise<Booking | null> {
  if (!/^[\w-]{32}$/.test(token)) return null
  let b = await loadBooking('access_token', token)
  if (!b) return null
  const ask = b.status === 'held' || b.status === 'expired' ? b.sessionId : b.balance > 0 ? b.balanceSessionId : null
  if (ask) {
    await getSession(ask).then(settle).catch(err => console.error('[booking] payment check failed:', err instanceof Error ? err.message : err))
    b = await loadBooking('access_token', token)
  }
  return b
}

export async function balancePage(token: string): Promise<string | 'paid' | null> {
  let b = await openBooking(token)
  if (!b || !['confirmed', 'checked_in', 'checked_out'].includes(b.status)) return null
  if (b.balanceSessionId) {
    const old = await closeSession(b.balanceSessionId)
    if (old.payment_status === 'paid') { await settle(old); b = (await openBooking(token))! }
    else if (old.status === 'open') throw new Error('the earlier payment page is still open')
  }
  if (b.balance === 0) return 'paid'
  const back = `${siteUrl()}/booking/${token}`
  const s = await createSession({
    ref: b.id, about: 'reservation', kind: 'balance', cents: b.balance, email: b.contact.email, key: `balance:${b.id}:${randomBytes(8).toString('hex')}`,
    title: `Balance for ${b.code}`, detail: `${b.quote.stay}, ${longDate(b.from)} to ${longDate(b.to)}`,
    successUrl: `${back}?paid={CHECKOUT_SESSION_ID}`, cancelUrl: back,
  })
  await query('UPDATE reservations SET balance_session_id = $2 WHERE id = $1', [b.id, s.id])
  return s.url
}

export const dollars = (c: number) => `$${(c / 100).toFixed(2)}`
export const balanceDue = (from: string) => addDays(from, -30)

/** One mail to the guest and one to the office, once per reservation. */
async function sendConfirmation(id: string) {
  const claim = await query(`UPDATE reservations SET confirmation_sent_at = now()
    WHERE id = $1 AND confirmation_sent_at IS NULL AND (status = 'confirmed' OR needs_review IS NOT NULL) RETURNING access_token`, [id])
  if (!claim.length) return
  const b = (await loadBooking('id', id))!
  const link = `${siteUrl()}/booking/${claim[0].access_token}`
  const tag = b.test ? '[TEST] ' : ''
  const facts = [
    `Reservation: ${b.code}`,
    `Stay: ${b.quote.stay}${b.quote.requestedSite ? `, site ${b.label}` : ''}`,
    `Arrive: ${longDate(b.from)}`, `Depart: ${longDate(b.to)}`, `Guests aged 12 or older: ${b.guests}`,
    ...(b.quote.animals.pets ? [`Dogs: ${b.quote.animals.pets}`] : []), ...(b.quote.animals.horses ? [`Extra horses: ${b.quote.animals.horses}`] : []),
    ...b.quote.extras.map(e => `Extra: ${e.qty} x ${e.name}`),
    ...(b.quote.member?.freeNights ? [`Free nights used: ${b.quote.member.freeNights}`] : []),
    `Total with GST: ${dollars(b.total)}`, ...(b.quote.member?.credits ? [`Paid with credits: ${dollars(b.quote.member.credits)}`] : []), `Paid: ${dollars(b.paid)}`,
    b.balance > 0 ? `Balance: ${dollars(b.balance)}, due ${longDate(balanceDue(b.from))}` : 'Balance: none',
  ]
  try {
    if (b.needsReview) {
      await sendMail({ to: staffInbox(), subject: `${tag}ACTION: ${b.code} was paid late, and its spot may be taken`, replyTo: b.contact.email,
        text: [...facts, '', `Guest: ${b.contact.name}, ${b.contact.phone}, ${b.contact.email}`, 'Find another spot, or refund the payment in Stripe.'].join('\n') })
      return
    }
    if (b.contact.email) await sendMail({ to: process.env.MAIL_ALL_TO ?? b.contact.email, replyTo: staffInbox(), subject: `${tag}Your stay is reserved: ${b.code}`,
      text: [`Hello ${b.contact.name},`, '', b.test ? 'This is a test. No money moved, and no stay is reserved.' : 'Your stay at Wells Gray Golf & RV Resort is reserved.', '',
        ...facts, '', `See your reservation${b.balance > 0 ? ' or pay the balance' : ''}: ${link}`, 'Keep this link private. Anyone who has it can see your reservation.', '',
        LATE, '', POLICY, '', '6624 Clearwater Valley Road, Clearwater, BC', '(250) 674-0009', 'Phone signal is weak in the valley, so save the map before you leave Clearwater.'].join('\n') })
    // The guest has their mail. A failure from here on must not send it twice.
    await sendMail({ to: staffInbox(), replyTo: b.contact.email, subject: `${tag}New reservation ${b.code}: ${b.quote.stay}, ${b.from}`,
      text: [...facts, `Spot: ${b.label}${b.quote.requestedSite ? ' (guest asked for it)' : ' (we chose it)'}`, '',
        `Guest: ${b.contact.name}`, `Phone: ${b.contact.phone}`, `Email: ${b.contact.email}`,
        ...(b.lengthFt ? [`RV: ${b.rig ?? 'type not given'}, ${b.lengthFt} ft`] : []), `Notes: ${b.notes ?? 'none'}`].join('\n') })
      .catch(err => console.error(`[booking] office mail for ${b.code} failed:`, err instanceof Error ? err.message : err))
  } catch (err) {
    console.error(`[booking] confirmation for ${b.code} failed:`, err instanceof Error ? err.message : err)
    await query('UPDATE reservations SET confirmation_sent_at = NULL WHERE id = $1', [id])
  }
}

/** Sends a confirmation that failed earlier. Called when the guest opens their page. */
export const retryConfirmation = sendConfirmation
