import 'server-only'
import { randomBytes } from 'crypto'
import { query, transaction } from '@/lib/db'
import { CATEGORIES } from '@/lib/booking/catalog'
import { SITE_ITEMS } from '@/lib/booking/site-items'
import { resortToday } from '@/lib/booking/season'
import { paymentsMode } from '@/lib/pay/stripe'
import { forgetSettings } from '@/lib/settings'
import { checkfrontAhead, spotName, type CfBooking } from './checkfront-bookings'
import { DeskError } from './desk'

/**
 * The day the resort leaves Checkfront.
 *
 * planCopy reads every stay from today on and works out where each one goes.
 * It writes nothing, so staff can try it as often as they like. leaveCheckfront
 * does the copy and the change of source in one transaction: all or nothing.
 * Nothing is ever written to Checkfront.
 */
export interface CopyStay {
  code: string; name: string; email: string; phone: string; item: number; label: string | null; spot: string; category: string
  from: string; to: string; total: number; paid: number; extras: { name: string; qty: number }[]; status: 'confirmed' | 'pending'
}
export interface CopyPlan { stays: CopyStay[]; dayOnly: { code: string; name: string; what: string; day: string }[]; clashes: string[] }

const SITE_OF = new Map(Object.entries(SITE_ITEMS).map(([n, item]) => [item, n]))
const OPTION = new Map(CATEGORIES.flatMap(c => c.options.map(o => [o.item, { category: c.slug, name: o.name }] as const)))
const PARENT = new Map(CATEGORIES.flatMap(c => c.sites.map(n => [n, c.options[0].item] as const)))
/** Checkfront's times are midnights on its own server, 5 or 6 hours after UTC. In BC that is still the evening before, so read them as UTC. */
const day = (unix: number) => new Date(unix * 1000).toISOString().slice(0, 10)
const cents = (v: string | number | undefined) => Math.round(Number(v ?? 0) * 100)

/** Splits one Checkfront booking into stays, one for each spot. */
export function splitBooking(b: CfBooking): { stays: CopyStay[]; dayOnly: CopyPlan['dayOnly'] } {
  const items = Object.values(b.items ?? {})
  const spots: Omit<CopyStay, 'code' | 'total' | 'paid' | 'extras'>[] = []
  const rest: { name: string; qty: number }[] = []
  for (const i of items) {
    const n = SITE_OF.get(Number(i.id))
    const opt = OPTION.get(Number(i.id))
    const from = day(i.start_date), to = day(i.end_date)
    const lodging = n || opt || /site|cabin|dome|camper|wheel|cottage|house/i.test(i.name)
    if (!lodging || to <= from) { rest.push({ name: spotName(i.name), qty: Number(i.qty) || 1 }); continue }
    const parent = n ? PARENT.get(Number(n)) : undefined
    const known = opt ?? (parent ? OPTION.get(parent) : undefined)
    const numbered = /^#0*(\d+)/.exec(i.name)?.[1] ?? null
    for (let k = 0; k < Math.max(1, Number(i.qty) || 1); k++) {
      spots.push({
        name: b.customer_name, email: (b.customer_email ?? '').toLowerCase(), phone: b.customer_phone ?? '', item: known ? parent ?? Number(i.id) : 0,
        label: n ?? (known ? null : numbered), spot: known && n ? `Site ${n}` : spotName(i.name), category: known?.category ?? 'other-spots', from, to,
        status: b.status_id === 'PEND' || b.status_id === 'WAIT' || b.status_id === 'HOLD' ? 'pending' : 'confirmed',
      })
    }
  }
  if (!spots.length) return { stays: [], dayOnly: [{ code: b.id, name: b.customer_name, what: rest.map(r => `${r.qty} x ${r.name}`).join(', ') || 'Nothing', day: day(b.start_date) }] }
  // The money of the whole booking stays on the first spot, so the totals still add up.
  return { dayOnly: [], stays: spots.map((s, k) => ({ ...s, code: spots.length > 1 ? `${b.id}-${k + 1}` : b.id, total: k ? 0 : cents(b.total), paid: k ? 0 : cents(b.amount_paid), extras: k ? [] : rest })) }
}

export async function planCopy(today = resortToday()): Promise<CopyPlan> {
  const bookings = await checkfrontAhead(today)
  const all = bookings.map(splitBooking)
  // A copy that is one day off would be worse than no copy. Checkfront also writes the dates in words: they must agree.
  bookings.forEach((b, i) => {
    const first = [...all[i].stays.map(s => s.from), ...all[i].dayOnly.map(d => d.day)].sort()[0]
    if (b.arrives && first && b.arrives !== first) throw new Error(`the dates of ${b.id} do not agree: ${b.arrives} and ${first}`)
  })
  const stays = all.flatMap(x => x.stays).filter(s => s.to > today).sort((a, b) => a.from.localeCompare(b.from))
  const clashes: string[] = []
  stays.forEach((a, i) => {
    if (!a.label) return
    for (const b of stays.slice(i + 1)) if (b.label === a.label && b.from < a.to && b.to > a.from) clashes.push(`${a.spot}: ${a.code} (${a.name}) and ${b.code} (${b.name}) are both there from ${b.from}.`)
  })
  return { stays, dayOnly: all.flatMap(x => x.dayOnly).filter(d => d.day >= today), clashes }
}

/** Copies every stay and starts to use our own prices and calendar. */
export async function leaveCheckfront(staffId: string, today = resortToday()): Promise<{ copied: number }> {
  if (paymentsMode() === 'off') throw new DeskError('Turn on payments first. Without them, guests could not book at all.')
  const plan = await planCopy(today)
  if (plan.clashes.length) throw new DeskError(`Two stays have the same site. Correct this in Checkfront first. ${plan.clashes[0]}`)
  if (!plan.stays.length) throw new DeskError('Checkfront returned no stays. Nothing was changed.')
  try {
    await transaction(async q => {
      const [now] = await q(`SELECT value FROM settings WHERE key = 'source' FOR UPDATE`)
      if (now?.value === 'own') throw new DeskError('This was already done.')
      for (const s of plan.stays) {
        const [first, ...rest] = (s.name || 'No name').split(/\s+/)
        const [g] = s.email
          ? await q(`INSERT INTO guests (email, phone, first_name, last_name) VALUES ($1, $2, $3, $4) ON CONFLICT (email) DO UPDATE SET updated_at = now() RETURNING id`, [s.email, s.phone || null, first, rest.join(' ') || null])
          : await q(`INSERT INTO guests (phone, first_name, last_name) VALUES ($1, $2, $3) RETURNING id`, [s.phone || null, first, rest.join(' ') || null])
        const nights = Math.round((Date.parse(s.to) - Date.parse(s.from)) / 864e5)
        const snapshot = { stay: s.item ? OPTION.get(s.item)!.name : s.spot, category: s.category, requestedSite: s.label ? Number(s.label) : null, nights, item: s.item || null, animals: { pets: 0, horses: 0 }, extras: s.extras, source: 'copied from Checkfront' }
        // A stay that was copied in an earlier try is brought up to date, not doubled.
        const [r] = await q(`INSERT INTO reservations (code, guest_id, status, channel, arrives_on, departs_on, adults, quote_snapshot, cancellation_policy, total_cents, contact, access_token, confirmation_sent_at)
          VALUES ($1, $2, 'confirmed', 'checkfront', $3, $4, 2, $5, '{}', $6, $7, $8, now())
          ON CONFLICT (code) DO UPDATE SET status = 'confirmed', arrives_on = $3, departs_on = $4, quote_snapshot = $5, total_cents = $6, contact = $7, channel = 'checkfront' RETURNING id`,
          [s.code, g.id, s.from, s.to, JSON.stringify(snapshot), s.total, JSON.stringify({ name: s.name, email: s.email, phone: s.phone }), randomBytes(24).toString('base64url')])
        await q('DELETE FROM reservation_units WHERE reservation_id = $1', [r.id])
        await q(`DELETE FROM payments WHERE reservation_id = $1 AND method = 'checkfront'`, [r.id])
        if (s.status === 'pending') await q(`UPDATE reservations SET staff_notes = COALESCE(staff_notes, 'Checkfront showed this stay as pending. Ask the guest if they still come.') WHERE id = $1`, [r.id])
        if (!s.item) {
          await q(`INSERT INTO inventory_units (category_id, label) SELECT id, $1 FROM unit_categories WHERE slug = 'other-spots' ON CONFLICT DO NOTHING`, [s.spot])
          // Places like the lower house take more than one RV, so each stay gets the first free number.
          for (let n = 2; n <= 9; n++) await q(`INSERT INTO inventory_units (category_id, label) SELECT id, $1 FROM unit_categories WHERE slug = 'other-spots' ON CONFLICT DO NOTHING`, [`${s.spot} ${n}`])
        }
        const units = await q(`SELECT u.id FROM inventory_units u JOIN unit_categories c ON c.id = u.category_id
           WHERE CASE WHEN $1::int > 0 THEN u.active AND u.product_item = $1 AND ($2::text IS NULL OR u.label = $2) ELSE c.slug = 'other-spots' AND (u.label = $3 OR u.label LIKE $3 || ' _') END
             AND NOT EXISTS (SELECT 1 FROM reservation_units ru WHERE ru.unit_id = u.id AND ru.active AND ru.stay && daterange($4::date, $5::date, '[)'))
           ORDER BY length(u.label), u.label LIMIT 1`, [s.item, s.item ? s.label : null, s.spot, s.from, s.to])
        if (!units.length) throw new DeskError(`There is no free spot for ${s.code} (${s.name}): ${s.spot}, ${s.from} to ${s.to}. Nothing was copied.`)
        await q('INSERT INTO reservation_units (reservation_id, unit_id, arrives_on, departs_on) VALUES ($1, $2, $3, $4)', [r.id, units[0].id, s.from, s.to])
        if (s.paid > 0) await q(`INSERT INTO payments (reservation_id, guest_id, method, amount_cents, status, idempotency_key) VALUES ($1, $2, 'checkfront', $3, 'succeeded', $4)`, [r.id, g.id, s.paid, `checkfront:${s.code}`])
      }
      await q(`INSERT INTO settings (key, value, updated_by) VALUES ('source', '"own"', $1) ON CONFLICT (key) DO UPDATE SET value = '"own"', updated_by = $1, updated_at = now()`, [staffId])
      await q(`INSERT INTO audit_log (actor_staff, action, entity, after) VALUES ($1, 'leave_checkfront', 'settings', $2)`, [staffId, JSON.stringify({ stays: plan.stays.length })])
    })
  } finally { forgetSettings() }
  return { copied: plan.stays.length }
}

/** Back to Checkfront. The copies stop blocking their spots, because Checkfront counts those stays itself. */
export async function returnToCheckfront(staffId: string): Promise<void> {
  await transaction(async q => {
    const [touched] = await q(`SELECT 1 FROM reservations r JOIN audit_log a ON a.entity_id = r.id AND a.entity = 'reservation' WHERE r.channel = 'checkfront' LIMIT 1`)
    if (touched) throw new DeskError('Staff already changed copied stays here, and Checkfront does not know that. Ask for help before you go back.')
    await q(`UPDATE reservation_units ru SET active = FALSE FROM reservations r WHERE r.id = ru.reservation_id AND r.channel = 'checkfront'`)
    await q(`UPDATE reservations SET status = 'cancelled' WHERE channel = 'checkfront'`)
    await q(`UPDATE settings SET value = '"checkfront"', updated_by = $1, updated_at = now() WHERE key = 'source'`, [staffId])
    await q(`INSERT INTO audit_log (actor_staff, action, entity) VALUES ($1, 'return_to_checkfront', 'settings')`, [staffId])
  })
  forgetSettings()
}

export const copiedStays = async () => Number((await query<{ n: string }>(`SELECT COUNT(*) AS n FROM reservations WHERE channel = 'checkfront' AND status <> 'cancelled'`))[0].n)
