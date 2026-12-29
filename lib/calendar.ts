import 'server-only'
import { query, transaction } from '@/lib/db'
import { addDays, isIsoDate, resortToday } from '@/lib/booking/season'
import { DeskError } from '@/lib/admin/desk'
import { newToken } from '@/lib/token'

/**
 * Calendar sync with other booking sites (iCal). They read our address for a
 * spot and close the dates we sold. We read theirs and close the dates they sold.
 * It is slow by nature: most sites read it only every few hours.
 */
const HOSTS = /(^|\.)(airbnb\.(com|ca)|booking\.com|vrbo\.com|homeaway\.(com|ca)|expedia\.(com|ca)|hipcamp\.com|campspot\.com|rvezy\.com|outdoorsy\.com|calendar\.google\.com|tripadvisor\.(com|ca))$/
export function feedUrl(raw: string): string {
  let u: URL
  try { u = new URL(raw.trim()) } catch { throw new DeskError('That is not a calendar address.') }
  if (u.protocol !== 'https:' || u.port || u.username || !HOSTS.test(u.hostname)) throw new DeskError('We only read calendars from known booking sites, such as Airbnb, Booking.com, Vrbo and Hipcamp.')
  return u.href
}

/** `sold` = the other site says in words that this is a reservation, not only closed. */
export interface Busy { from: string; to: string; sold?: boolean }
const day = (v: string) => { const m = /^(\d{4})(\d{2})(\d{2})/.exec(v); const d = m ? `${m[1]}-${m[2]}-${m[3]}` : ''; return isIsoDate(d) ? d : null }

/** The busy dates in an iCal file. Throws when it is not one, so a fault page never opens all dates. */
export function readCalendar(text: string): Busy[] {
  const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/)
  if (lines[0]?.trim() !== 'BEGIN:VCALENDAR' || !lines.some(l => l.trim() === 'END:VCALENDAR')) throw new Error('the answer is not a calendar')
  const out: Busy[] = []
  let e: Record<string, string> | null = null
  for (const l of lines) {
    if (l === 'BEGIN:VEVENT') e = {}
    else if (l === 'END:VEVENT' && e) {
      const from = day(e.DTSTART ?? '')
      if (from && e.STATUS !== 'CANCELLED') { const to = day(e.DTEND ?? '') ?? addDays(from, 1); out.push({ from, to: to > from ? to : addDays(from, 1), sold: /reserv|booked/i.test(e.SUMMARY ?? '') }) }
      e = null
    } else if (e) { const i = l.indexOf(':'); if (i > 0) e[l.slice(0, i).split(';')[0]] = l.slice(i + 1).trim() }
  }
  return out
}

/** Dates that are closed for others: our stays, and blocks that staff made. Never the dates that came from that same calendar. */
export async function writeCalendar(token: string, today = resortToday()): Promise<string | null> {
  const [c] = await query<{ id: string; unit_id: string }>('SELECT id, unit_id FROM calendars WHERE token = $1', [token])
  if (!c) return null
  const busy = await query<Busy>(`SELECT ru.arrives_on::text AS "from", ru.departs_on::text AS "to" FROM reservation_units ru JOIN reservations r ON r.id = ru.reservation_id
       WHERE ru.unit_id = $1 AND ru.active AND ru.departs_on >= $2 AND r.channel NOT LIKE '%_test'
     UNION SELECT starts_on::text, ends_on::text FROM unit_blocks WHERE unit_id = $1 AND ends_on >= $2 AND calendar_id IS DISTINCT FROM $3 ORDER BY 1`, [c.unit_id, today, c.id])
  const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '')
  const d = (s: string) => s.replace(/-/g, '')
  // No names and no codes: other companies get dates only.
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Wells Gray Resort//Booking//EN', 'CALSCALE:GREGORIAN',
    ...busy.flatMap(b => ['BEGIN:VEVENT', `UID:${c.unit_id}-${d(b.from)}@wellsgrayresort.ca`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d(b.from)}`, `DTEND;VALUE=DATE:${d(b.to)}`, 'SUMMARY:Not available', 'END:VEVENT']),
    'END:VCALENDAR', ''].join('\r\n')
}

export interface Calendar { id: string; name: string; token: string; url: string | null; spot: string; lastOk: string | null; problem: string | null; nights: number }
export const loadCalendars = () => query<Calendar>(`SELECT k.id, k.name, k.token, k.url, CASE WHEN c.picks_specific_unit THEN 'Site ' || u.label ELSE u.label END AS spot, to_char(k.last_ok AT TIME ZONE 'America/Vancouver', 'Mon DD, HH12:MI am') AS "lastOk", k.problem,
    COALESCE((SELECT SUM(b.ends_on - b.starts_on) FROM unit_blocks b WHERE b.calendar_id = k.id AND b.ends_on >= CURRENT_DATE), 0)::int AS nights
  FROM calendars k JOIN inventory_units u ON u.id = k.unit_id JOIN unit_categories c ON c.id = u.category_id ORDER BY k.created_at`)

export async function addCalendar(staffId: string, o: { unit: string; name: string; url: string }): Promise<string> {
  if (!/^[0-9a-f-]{36}$/.test(o.unit)) throw new DeskError('Choose a spot.')
  if (!o.name.trim()) throw new DeskError('Type the name of the booking site.')
  const [c] = await query<{ id: string }>('INSERT INTO calendars (unit_id, name, url, token, created_by) VALUES ($1, $2, $3, $4, $5) RETURNING id', [o.unit, o.name.trim().slice(0, 80), o.url.trim() ? feedUrl(o.url) : null, newToken(), staffId])
  return c.id
}
export const removeCalendar = async (id: string) => { if (/^[0-9a-f-]{36}$/.test(id)) await query('DELETE FROM calendars WHERE id = $1', [id]) }

/** Reads one calendar and closes its dates. When it cannot be read, the old dates stay closed. */
export async function pull(c: { id: string; url: string }, today = resortToday()): Promise<void> {
  try {
    const res = await fetch(feedUrl(c.url), { method: 'GET', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(15_000), headers: { 'User-Agent': 'WellsGrayResortCalendar/1.0' } })
    if (!res.ok) throw new Error(`the booking site answered ${res.status}`)
    const text = await res.text()
    if (text.length > 2_000_000) throw new Error('the calendar is too large')
    const busy = readCalendar(text).filter(b => b.to > today)
    const clash = await transaction(async q => {
      const [u] = await q('SELECT k.unit_id, u.product_item FROM calendars k JOIN inventory_units u ON u.id = k.unit_id WHERE k.id = $1 FOR UPDATE OF k', [c.id])
      if (!u) return null
      // The same lock that a sale takes.
      await q('SELECT pg_advisory_xact_lock($1)', [700_000 + Number(u.product_item)])
      await q('DELETE FROM unit_blocks WHERE calendar_id = $1', [c.id])
      let found: string | null = null
      for (const b of busy) {
        // Booking sites send our own dates back to us. Those begin and end exactly where one of our stays or blocks does.
        const ours = await q(`SELECT ru.arrives_on::text AS a, ru.departs_on::text AS d, r.code FROM reservation_units ru JOIN reservations r ON r.id = ru.reservation_id WHERE ru.unit_id = $1 AND ru.active AND ru.stay && daterange($2::date, $3::date, '[)')
          UNION ALL SELECT starts_on::text, ends_on::text, NULL FROM unit_blocks WHERE unit_id = $1 AND stay && daterange($2::date, $3::date, '[)') ORDER BY 1`, [u.unit_id, b.from, b.to])
        const echo = ours.length > 0 && !b.sold && (String(ours[0].a) === b.from || (b.from <= today && String(ours[0].a) <= today)) && String(ours.at(-1)!.d) === b.to && ours.every((o, i) => i === 0 || String(o.a) <= String(ours[i - 1].d))
        if (echo) continue
        await q(`INSERT INTO unit_blocks (unit_id, starts_on, ends_on, reason, calendar_id) SELECT unit_id, $2, $3, name, id FROM calendars WHERE id = $1`, [c.id, b.from, b.to])
        const stay = ours.find(o => o.code)
        if (stay) found = `${b.from} to ${b.to} is sold there, and ${stay.code} is sold here. Call the guest.`
      }
      return found
    })
    await query('UPDATE calendars SET last_ok = now(), problem = $2 WHERE id = $1', [c.id, clash])
  } catch (err) {
    await query('UPDATE calendars SET problem = $2 WHERE id = $1', [c.id, `We could not read this calendar: ${err instanceof Error ? err.message : 'no answer'}.`.slice(0, 300)])
  }
}
export async function pullAll(): Promise<void> {
  const due = await query<{ id: string; url: string }>(`SELECT id, url FROM calendars WHERE url IS NOT NULL AND (last_ok IS NULL OR last_ok < now() - interval '25 minutes') LIMIT 40`)
  for (const c of due) await pull(c)
}
