import 'server-only'
import { query } from '@/lib/db'
import { usesOwn } from '@/lib/booking/checkfront'
import { addDays, resortToday } from '@/lib/booking/season'
import { checkfrontByCode } from '@/lib/admin/checkfront-bookings'
import { splitBooking } from '@/lib/admin/switch'
import { hash, newToken } from '@/lib/token'

/** A guest's stay, found with the reservation code and the last name. Sign-in is not needed. */
export interface Spot { spot: string; site: number | null; from: string; to: string }
export interface Pass { code: string; name: string; spots: Spot[]; reservationId: string | null }

const COOKIE = 'wgr_stay'
const cookies = async () => (await import('next/headers')).cookies()
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f'’‘ʼ`]/g, '').toLowerCase().replace(/[^\p{L}]+/gu, ' ').trim()

/** "Berg" and "van der Berg" both match "Anna van der Berg". */
export function sameName(full: string, typed: string): boolean {
  const [f, t] = [plain(full), plain(typed)]
  return t.length > 0 && (f === t || f.endsWith(` ${t}`))
}

async function byCode(typed: string, today: string): Promise<Pass | null> {
  const code = typed.trim().toUpperCase().replace(/\s+/g, '')
  if (!/^[A-Z0-9-]{4,24}$/.test(code)) return null
  // One Checkfront booking with three sites became three stays: CODE-1, CODE-2, CODE-3.
  const ours = await query<{ id: string; code: string; name: string; label: string | null; numbered: boolean; stay: string; from: string; to: string }>(`
    SELECT r.id, r.code, r.contact->>'name' AS name, u.label, COALESCE(c.picks_specific_unit, FALSE) AS numbered, r.quote_snapshot->>'stay' AS stay, r.arrives_on::text AS "from", r.departs_on::text AS "to"
      FROM reservations r LEFT JOIN reservation_units ru ON ru.reservation_id = r.id LEFT JOIN inventory_units u ON u.id = ru.unit_id LEFT JOIN unit_categories c ON c.id = u.category_id
     WHERE (r.code = $1 OR r.code LIKE $1 || '-_') AND r.status IN ('confirmed','checked_in') AND r.channel <> 'checkfront_migration' AND r.departs_on >= $2 ORDER BY r.code`, [code, today])
  if (ours.length) {
    return { code, name: ours[0].name, reservationId: ours[0].id,
      spots: ours.map(o => ({ spot: o.numbered ? `Site ${o.label}` : o.stay, site: o.numbered ? Number(o.label) : null, from: o.from, to: o.to })) }
  }
  if (await usesOwn()) return null
  const b = await checkfrontByCode(code)
  const spots = b ? splitBooking(b).stays.filter(s => s.to >= today).map(s => ({ spot: s.spot, site: s.label ? Number(s.label) : null, from: s.from, to: s.to })) : []
  return b && spots.length ? { code, name: b.customer_name, reservationId: null, spots } : null
}

export async function findStay(code: string, lastName: string, today = resortToday()): Promise<Pass | null> {
  const p = await byCode(code, today)
  return p && sameName(p.name, lastName) ? p : null
}

export async function givePass(p: Pass): Promise<string> {
  const token = newToken()
  const last = addDays(p.spots.map(s => s.to).sort().at(-1)!, 2)
  await query('DELETE FROM stay_passes WHERE expires_at < now()')
  await query('INSERT INTO stay_passes (token_hash, code, name, spots, reservation_id, expires_at) VALUES ($1, $2, $3, $4, $5, $6::date)', [hash(token), p.code, p.name, JSON.stringify(p.spots), p.reservationId, last])
  return token
}
export async function rememberPass(p: Pass): Promise<void> {
  const token = await givePass(p)
  ;(await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' && !process.env.SITE_URL?.startsWith('http://'), path: '/', maxAge: 60 * 86_400 })
}
export const forgetPass = async () => { (await cookies()).delete(COOKIE) }

/** The stay of this visitor. Staff may have moved it, so it is read again each time. */
export async function passFor(token: string, today = resortToday()): Promise<Pass | null> {
  const [r] = await query<{ code: string; name: string; spots: Spot[]; reservation_id: string | null }>('SELECT code, name, spots, reservation_id FROM stay_passes WHERE token_hash = $1 AND expires_at > now()', [hash(token)])
  if (!r) return null
  try {
    return await byCode(r.code, today)
  } catch (err) {
    console.error('[guest] stay refresh failed:', err instanceof Error ? err.message : err)
    return { code: r.code, name: r.name, spots: r.spots, reservationId: r.reservation_id }
  }
}
export async function currentPass(): Promise<Pass | null> {
  const t = (await cookies()).get(COOKIE)?.value
  return t ? passFor(t) : null
}

// ---------------------------------------------------------------- arrival ---

/** "I am here", for guests who come after the office closes. Pressing it again changes nothing. */
export async function sayHere(p: Pass, today = resortToday()): Promise<boolean> {
  const now = p.spots.filter(s => s.from <= today && s.to >= today)
  if (!now.length) return false
  await query(`INSERT INTO arrivals (code, name, spot, on_day, reservation_id) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (code, on_day) DO NOTHING`,
    [p.code, p.name, now.map(s => s.spot).join(', '), now[0].from, p.reservationId])
  return true
}
export const isHere = async (p: Pass) => (await query('SELECT 1 FROM arrivals WHERE code = $1 AND on_day = ANY($2::date[])', [p.code, p.spots.map(s => s.from)])).length > 0
export interface Arrival { id: string; code: string; name: string; spot: string; at: string; stayId: string | null }
export const newArrivals = () => query<Arrival>(`SELECT id, code, name, spot, to_char(created_at AT TIME ZONE 'America/Vancouver', 'Mon DD, HH12:MI am') AS at, reservation_id AS "stayId" FROM arrivals WHERE seen_by IS NULL ORDER BY created_at`)
export const seeArrival = async (staffId: string, id: string) => { if (/^[0-9a-f-]{36}$/.test(id)) await query('UPDATE arrivals SET seen_by = $2 WHERE id = $1', [id, staffId]) }
