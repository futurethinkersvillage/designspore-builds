import 'server-only'
import { query, transaction } from '@/lib/db'
import { findCategory } from '@/lib/booking/catalog'
import { siteLength } from '@/lib/booking/fit'
import { siteMap } from '@/lib/booking/map-data'
import { dollars, loadBooking, type Booking } from '@/lib/booking/reserve'
import { addDays, longDate, resortToday } from '@/lib/booking/season'
import { sendMail, staffInbox } from '@/lib/mail'
import { LedgerError } from '@/lib/engine/ledger'
import { balanceIn, balances, give, payWithCredits, returnNights } from '@/lib/members/wallet'
import { StripeError, createRefund, paymentsMode } from '@/lib/pay/stripe'

/** Everything staff can do to one of our own stays. Each change goes in audit_log. */

/** A sentence for the person at the desk. Anything else that is thrown is a fault. */
export class DeskError extends Error {}

type Q = (text: string, params?: unknown[]) => Promise<Record<string, unknown>[]>
const isId = (s: string) => /^[0-9a-f-]{36}$/.test(s)
const audit = (q: Q, staffId: string, action: string, id: string, before: unknown, after: unknown) =>
  q(`INSERT INTO audit_log (actor_staff, action, entity, entity_id, before, after) VALUES ($1, $2, 'reservation', $3, $4, $5)`,
    [staffId, action, id, JSON.stringify(before), JSON.stringify(after)])

async function lock(q: Q, id: string) {
  const [r] = isId(id) ? await q('SELECT *, arrives_on::text AS a, departs_on::text AS d FROM reservations WHERE id = $1 FOR UPDATE', [id]) : []
  if (!r) throw new DeskError('We cannot find that stay.')
  return r
}

// ------------------------------------------------------------------ lists ---

export interface DeskStay { id: string; code: string; name: string; phone: string; spot: string; from: string; to: string; status: string; balance: number; attention: string | null }

const LIST = `
  SELECT r.id, r.code, r.contact->>'name' AS name, r.contact->>'phone' AS phone, r.arrives_on::text AS "from", r.departs_on::text AS "to", r.status,
         CASE WHEN c.picks_specific_unit THEN 'Site ' || u.label ELSE COALESCE(u.label, 'No spot') END AS spot,
         r.total_cents - COALESCE((SELECT SUM(amount_cents) FROM payments p WHERE p.reservation_id = r.id AND p.status = 'succeeded'), 0) AS balance,
         CASE WHEN r.needs_review IS NOT NULL THEN r.needs_review
              WHEN EXISTS (SELECT 1 FROM payments p WHERE p.reservation_id = r.id AND p.refund_of IS NOT NULL AND p.status IN ('pending','failed')) THEN 'A refund did not go through.'
              WHEN r.status = 'confirmed' AND r.confirmation_sent_at IS NULL AND r.contact->>'email' <> '' THEN 'The guest did not get their mail.' END AS attention
    FROM reservations r
    LEFT JOIN reservation_units ru ON ru.reservation_id = r.id
    LEFT JOIN inventory_units u ON u.id = ru.unit_id
    LEFT JOIN unit_categories c ON c.id = u.category_id
   WHERE r.channel <> 'checkfront_migration' AND `
const list = async (where: string, params: unknown[]) =>
  (await query<DeskStay>(LIST + where, params)).map(r => ({ ...r, balance: ['cancelled', 'expired'].includes(r.status) ? 0 : Math.max(0, Number(r.balance)) }))

export const ourDay = (day: string) =>
  list(`r.status IN ('confirmed','checked_in','checked_out') AND r.arrives_on <= $1 AND r.departs_on >= $1 ORDER BY r.contact->>'name'`, [day])

export const needsAttention = async () =>
  (await list(`(r.needs_review IS NOT NULL OR r.status IN ('confirmed','cancelled')) AND r.departs_on >= CURRENT_DATE - 30 ORDER BY r.arrives_on`, [])).filter(r => r.attention)

export const findStays = (text: string) =>
  list(`r.status <> 'held' AND (r.code ILIKE $1 OR r.contact->>'name' ILIKE $1 OR r.contact->>'email' ILIKE $1
        OR (length($2) >= 4 AND regexp_replace(r.contact->>'phone', '\\D', '', 'g') LIKE '%' || $2 || '%'))
        ORDER BY r.arrives_on DESC LIMIT 50`, [`%${text.replace(/[\\%_]/g, '\\$&')}%`, text.replace(/\D/g, '')])

// --------------------------------------------------------------- one stay ---

export interface Payment { id: string; method: string; amount: number; status: string; refundOf: string | null; at: string; by: string | null }
export interface FreeSite { number: number; lengthFt: number | null; tooShort: boolean }
export interface StayDetail { booking: Booking; payments: Payment[]; staffNotes: string; review: string | null; mailSent: boolean; locked: boolean; token: string; freeSites: FreeSite[]; history: { action: string; at: string; by: string | null }[]; guestId: string; credits: number }

export async function loadStay(id: string): Promise<StayDetail | null> {
  if (!isId(id)) return null
  const booking = await loadBooking('id', id)
  if (!booking) return null
  const [r] = await query<Record<string, string | boolean | null>>('SELECT guest_id, staff_notes, needs_review, confirmation_sent_at, site_locked, access_token FROM reservations WHERE id = $1', [id])
  const payments = await query<Payment>(`SELECT p.id, p.method, p.amount_cents::float8 AS amount, p.status, p.refund_of AS "refundOf",
      to_char(p.created_at AT TIME ZONE 'America/Vancouver', 'YYYY-MM-DD') AS at, s.name AS by
    FROM payments p LEFT JOIN staff s ON s.id = p.recorded_by WHERE p.reservation_id = $1 ORDER BY p.created_at`, [id])
  const guestId = String(r.guest_id)
  const history = await query<StayDetail['history'][number]>(`SELECT a.action, to_char(a.occurred_at AT TIME ZONE 'America/Vancouver', 'Mon DD, HH24:MI') AS at, s.name AS by
    FROM audit_log a LEFT JOIN staff s ON s.id = a.actor_staff WHERE a.entity = 'reservation' AND a.entity_id = $1 ORDER BY a.id`, [id])
  return {
    booking, payments, history, guestId, credits: balanceIn(await balances(guestId), 'credits_general'), staffNotes: String(r.staff_notes ?? ''), review: (r.needs_review as string) ?? null,
    mailSent: r.confirmation_sent_at !== null, locked: r.site_locked === true, token: String(r.access_token ?? ''),
    freeSites: isNumbered(booking) ? await freeSites(booking) : [],
  }
}

const isNumbered = (b: Booking) => Boolean(findCategory(b.quote.category)?.sites.length)

/** Numbered sites with nobody on them, by our own records. The page also checks Checkfront. */
async function freeSites(b: Booking): Promise<FreeSite[]> {
  const rows = await query<{ label: string }>(`SELECT u.label FROM inventory_units u JOIN unit_categories c ON c.id = u.category_id
     WHERE u.active AND u.product_item IS NOT NULL AND c.picks_specific_unit
       AND NOT EXISTS (SELECT 1 FROM reservation_units ru WHERE ru.unit_id = u.id AND ru.active AND ru.stay && daterange($1::date, $2::date, '[)'))
       AND NOT EXISTS (SELECT 1 FROM unit_blocks x WHERE x.unit_id = u.id AND x.stay && daterange($1::date, $2::date, '[)'))
     ORDER BY u.label::int`, [b.from, b.to])
  const map = await siteMap()
  return rows.map(r => {
    const n = Number(r.label)
    const lengthFt = siteLength(n, map.sites.find(s => s.site_number === n)?.max_rv_length_ft ?? null)
    return { number: n, lengthFt, tooShort: lengthFt !== null && b.lengthFt !== null && lengthFt < b.lengthFt }
  })
}

/** The only status changes a button can make. Cancelling has its own function, because of the money. */
const STEPS: Record<string, { from: string; to: string; early?: string }> = {
  check_in: { from: 'confirmed', to: 'checked_in', early: 'This guest arrives later. Check them in on their arrival day.' },
  undo_check_in: { from: 'checked_in', to: 'confirmed' },
  check_out: { from: 'checked_in', to: 'checked_out' },
  undo_check_out: { from: 'checked_out', to: 'checked_in' },
  no_show: { from: 'confirmed', to: 'no_show', early: 'Wait until their arrival day before you mark a no-show.' },
}

export async function step(staffId: string, id: string, action: string, today = resortToday()): Promise<void> {
  const s = STEPS[action]
  if (!s) throw new DeskError('We do not know that action.')
  await transaction(async q => {
    const r = await lock(q, id)
    if (r.status !== s.from) throw new DeskError('This stay changed in the meantime. Look at it again.')
    if (s.early && String(r.a) > today) throw new DeskError(s.early)
    await q('UPDATE reservations SET status = $2, updated_at = now() WHERE id = $1', [id, s.to])
    await audit(q, staffId, action, id, { status: s.from }, { status: s.to })
  })
}

/** Moves a stay to another numbered site. The price stays the same. Also rescues a stay that was paid too late. */
export async function move(staffId: string, id: string, site: number, isOpen: (from: string, to: string) => Promise<boolean>): Promise<void> {
  const b = isId(id) ? await loadBooking('id', id) : null
  if (!b || !isNumbered(b)) throw new DeskError('This stay cannot be moved here.')
  if (!(await isOpen(b.from, b.to))) throw new DeskError(`Site ${site} is taken in Checkfront for these dates.`)
  try {
    await transaction(async q => {
      const r = await lock(q, id)
      const rescue = r.status === 'expired' && r.needs_review !== null
      if (!rescue && !['confirmed', 'checked_in'].includes(String(r.status))) throw new DeskError('This stay is over or cancelled.')
      const [u] = await q(`SELECT u.id FROM inventory_units u JOIN unit_categories c ON c.id = u.category_id
         WHERE u.active AND c.picks_specific_unit AND u.product_item IS NOT NULL AND u.label = $1
           AND NOT EXISTS (SELECT 1 FROM unit_blocks x WHERE x.unit_id = u.id AND x.stay && daterange($2::date, $3::date, '[)'))`, [String(site), r.a, r.d])
      if (!u) throw new DeskError(`Site ${site} is closed for these dates.`)
      await q('UPDATE reservation_units SET unit_id = $2 WHERE reservation_id = $1', [id, u.id])
      // Turning a stay back on makes the database check its site again.
      if (rescue) await q(`UPDATE reservations SET status = 'confirmed', needs_review = NULL, confirmation_sent_at = NULL, updated_at = now() WHERE id = $1`, [id])
      await audit(q, staffId, 'move', id, { site: b.label }, { site: String(site) })
    })
  } catch (err) {
    if ((err as { code?: string }).code === '23P01') throw new DeskError(`Site ${site} is taken for these dates.`)
    throw err
  }
}

/** Money taken at the desk. `once` comes from the form, so a double press counts once. */
export async function takePayment(staffId: string, id: string, method: string, amountCents: number, once: string): Promise<void> {
  if (!['cash', 'clover', 'transfer', 'credits'].includes(method)) throw new DeskError('Choose how the guest paid.')
  if (!(amountCents > 0)) throw new DeskError('Type the amount.')
  await transaction(async q => {
    const r = await lock(q, id)
    const [dup] = await q('SELECT 1 FROM payments WHERE idempotency_key IN ($1, $2)', [`desk:${once}`, `credits:${once}`])
    if (dup) return
    if (!['confirmed', 'checked_in', 'checked_out'].includes(String(r.status))) throw new DeskError('This stay is cancelled.')
    const [{ paid }] = await q(`SELECT COALESCE(SUM(amount_cents), 0) AS paid FROM payments WHERE reservation_id = $1 AND status = 'succeeded'`, [id])
    const balance = Number(r.total_cents) - Number(paid)
    if (amountCents > balance) throw new DeskError(`The balance is only ${dollars(Math.max(0, balance))}.`)
    if (method === 'credits') {
      try { await payWithCredits(q, { id, guestId: String(r.guest_id), code: String(r.code), from: String(r.a) }, amountCents, once, staffId) } catch (err) {
        throw err instanceof LedgerError ? new DeskError('The guest does not have that many credits.') : err
      }
    } else await q(`INSERT INTO payments (reservation_id, guest_id, method, amount_cents, status, idempotency_key, recorded_by) VALUES ($1, $2, $3, $4, 'succeeded', $5, $6)`,
      [id, r.guest_id, method, amountCents, `desk:${once}`, staffId])
    await audit(q, staffId, 'payment', id, null, { method, amountCents })
  })
}

export async function saveNotes(staffId: string, id: string, notes: string): Promise<void> {
  await transaction(async q => {
    const r = await lock(q, id)
    await q('UPDATE reservations SET staff_notes = $2, updated_at = now() WHERE id = $1', [id, notes.trim().slice(0, 2000) || null])
    await audit(q, staffId, 'notes', id, { notes: r.staff_notes }, { notes })
  })
}

// ----------------------------------------------------- cancel and refund ---

/** What the policy gives back: all of it less the card fee, 30 days or more before arrival. */
export function policyRefund(d: { from: string; payments: Pick<Payment, 'method' | 'amount' | 'status'>[] }, today = resortToday()): number {
  const good = d.payments.filter(p => p.status === 'succeeded')
  const paid = good.reduce((n, p) => n + p.amount, 0)
  if (d.from < addDays(today, 30)) return 0
  // Stripe's usual Canadian card price. An estimate: staff can change the amount.
  const fees = good.filter(p => p.method === 'card' && p.amount > 0).reduce((n, p) => n + Math.round(p.amount * 0.029) + 30, 0)
  return Math.max(0, paid - fees)
}

/**
 * Cancels a stay and gives money back, newest payment first. The refund is
 * written before Stripe is asked, so a lost connection can never hide one.
 */
export async function cancelStay(staffId: string, id: string, refundCents: number, tellGuest: boolean): Promise<void> {
  if (!(refundCents >= 0)) throw new DeskError('Type the refund amount. Use 0 for no refund.')
  const cards = await transaction(async q => {
    const r = await lock(q, id)
    const late = r.status === 'expired' && r.needs_review !== null
    if (!late && !['confirmed', 'no_show'].includes(String(r.status))) throw new DeskError('This stay cannot be cancelled now.')
    const paid = await q(`SELECT p.id, p.method, p.amount_cents + COALESCE((SELECT SUM(x.amount_cents) FROM payments x WHERE x.refund_of = p.id), 0) AS remaining
        FROM payments p WHERE p.reservation_id = $1 AND p.amount_cents > 0 AND p.status = 'succeeded' ORDER BY p.created_at DESC`, [id])
    let left = refundCents
    const cardRows: string[] = []
    for (const p of paid) {
      const part = Math.min(left, Number(p.remaining))
      if (part <= 0) continue
      const card = p.method === 'card'
      const [row] = await q(`INSERT INTO payments (reservation_id, guest_id, method, amount_cents, status, refund_of, recorded_by) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
        [id, r.guest_id, p.method, -part, card ? 'pending' : 'succeeded', p.id, staffId])
      if (card) cardRows.push(String(row.id))
      if (p.method === 'credits') await give(q, { guestId: String(r.guest_id), bucket: 'credits_general', year: null, amount: part, text: `Credits back from ${r.code}`, key: `credits-back:${row.id}`, staffId, ref: { type: 'reservation', id } }, true)
      left -= part
    }
    // Free nights follow the same rule as money: back in time, or not at all.
    if (late || String(r.a) >= addDays(resortToday(), 30)) await returnNights(q, { id, guestId: String(r.guest_id), code: String(r.code), from: String(r.a) }, staffId)
    if (left > 0) throw new DeskError(`The guest paid only ${dollars(refundCents - left)}.`)
    await q(`UPDATE reservations SET status = 'cancelled', needs_review = NULL, updated_at = now() WHERE id = $1`, [id])
    await audit(q, staffId, 'cancel', id, { status: r.status }, { refundCents })
    return cardRows
  })
  for (const row of cards) await sendRefund(row)
  if (tellGuest) {
    const b = (await loadBooking('id', id))!
    if (b.contact.email) {
      await sendMail({ to: process.env.MAIL_ALL_TO ?? b.contact.email, replyTo: staffInbox(), subject: `${b.test ? '[TEST] ' : ''}Your stay is cancelled: ${b.code}`,
        text: [`Hello ${b.contact.name},`, '', `Your stay from ${longDate(b.from)} to ${longDate(b.to)} is cancelled.`,
          refundCents > 0 ? `Your refund is ${dollars(refundCents)}. A card refund usually takes 5 to 10 business days.` : 'There is no refund for this stay.',
          '', 'If you have a question, reply to this mail or call (250) 674-0009.'].join('\n') })
        .catch(err => console.error(`[desk] cancel mail for ${b.code} failed:`, err instanceof Error ? err.message : err))
    }
  }
}

/** Asks Stripe for one refund. A repeat after a lost answer uses the same key, so nobody is paid twice. */
export async function sendRefund(paymentId: string): Promise<void> {
  if (!isId(paymentId) || paymentsMode() === 'off') return
  const [p] = await query<{ cents: string; attempts: number; intent: string | null }>(`SELECT -p.amount_cents AS cents, p.attempts, o.stripe_payment_intent AS intent
     FROM payments p JOIN payments o ON o.id = p.refund_of WHERE p.id = $1 AND p.status IN ('pending','failed')`, [paymentId])
  if (!p?.intent) return
  try {
    const r = await createRefund(p.intent, Number(p.cents), `refund:${paymentId}:${p.attempts}`)
    if (r.status === 'failed' || r.status === 'canceled') throw new StripeError(402, `refund ${r.status}`)
    await query(`UPDATE payments SET status = 'succeeded' WHERE id = $1`, [paymentId])
  } catch (err) {
    console.error(`[desk] refund ${paymentId} failed:`, err instanceof Error ? err.message : err)
    // A clear "no" needs a new key next time. No answer keeps the old key.
    const refused = err instanceof StripeError && err.code < 500 && err.code !== 409 && err.code !== 429
    if (refused) await query(`UPDATE payments SET status = 'failed', attempts = attempts + 1 WHERE id = $1`, [paymentId])
  }
}

// ----------------------------------------------------------- closed spots ---

export interface Block { id: string; spot: string; from: string; to: string; reason: string }
export const loadBlocks = () => query<Block>(`SELECT b.id, CASE WHEN c.picks_specific_unit THEN 'Site ' || u.label ELSE u.label END AS spot,
    b.starts_on::text AS "from", b.ends_on::text AS "to", b.reason
  FROM unit_blocks b JOIN inventory_units u ON u.id = b.unit_id JOIN unit_categories c ON c.id = u.category_id WHERE b.ends_on >= CURRENT_DATE ORDER BY b.starts_on, u.label`)

export const loadSpots = () => query<{ id: string; name: string; category: string }>(`SELECT u.id, CASE WHEN c.picks_specific_unit THEN 'Site ' || u.label ELSE u.label END AS name, c.name AS category
  FROM inventory_units u JOIN unit_categories c ON c.id = u.category_id WHERE u.active AND u.product_item IS NOT NULL ORDER BY c.sort_order, length(u.label), u.label`)

export async function closeSpot(staffId: string, unitId: string, from: string, to: string, reason: string): Promise<void> {
  if (!isId(unitId)) throw new DeskError('Choose a spot.')
  if (!(to > from)) throw new DeskError('The last day must be after the first day.')
  await transaction(async q => {
    // The same lock that a sale takes, so a guest cannot book the spot in between.
    const [u] = await q('SELECT product_item FROM inventory_units WHERE id = $1', [unitId])
    if (!u) throw new DeskError('Choose a spot.')
    await q('SELECT pg_advisory_xact_lock($1)', [700_000 + Number(u.product_item)])
    const [taken] = await q(`SELECT r.code FROM reservation_units ru JOIN reservations r ON r.id = ru.reservation_id
      WHERE ru.unit_id = $1 AND ru.active AND ru.stay && daterange($2::date, $3::date, '[)') LIMIT 1`, [unitId, from, to])
    if (taken) throw new DeskError(`${taken.code} has this spot. Move that stay first.`)
    await q('INSERT INTO unit_blocks (unit_id, starts_on, ends_on, reason, created_by) VALUES ($1, $2, $3, $4, $5)', [unitId, from, to, reason.trim().slice(0, 200) || 'Closed', staffId])
  })
}

export async function openSpot(blockId: string): Promise<void> {
  if (isId(blockId)) await query('DELETE FROM unit_blocks WHERE id = $1', [blockId])
}
