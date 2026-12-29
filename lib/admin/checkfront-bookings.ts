import 'server-only'
import { addDays } from '@/lib/booking/season'

/**
 * The day's stays from Checkfront, for staff only. READ-ONLY: GET requests to
 * /booking. Guest details stay in memory for a few minutes and are never saved.
 */
const HOST = 'https://wellsgraygolfresorta.checkfront.com'
/** Stays longer than this that began earlier are not found. */
const LOOK_BACK_DAYS = 45
const DEAD = new Set(['STOP', 'VOID', 'DENY'])

export interface CfStay {
  code: string; name: string; phone: string; spot: string; from: string; to: string; dayOnly: boolean
  status: string; balance: number; url: string
}
interface Row { booking_id: number; code: string; status_id: string; status_name: string; customer_name: string; summary: string; date_desc: string; total: string; paid_total: string }

const cache = new Map<string, { at: number; value: unknown }>()
async function get<T>(path: string, keepMs: number): Promise<T> {
  const hit = cache.get(path)
  if (hit && Date.now() - hit.at < keepMs) return hit.value as T
  const auth = Buffer.from(`${process.env.CHECKFRONT_KEY}:${process.env.CHECKFRONT_SECRET}`).toString('base64')
  const res = await fetch(`${HOST}/api/3.0/${path}`, { method: 'GET', headers: { Authorization: `Basic ${auth}` }, cache: 'no-store', signal: AbortSignal.timeout(12_000) })
  if (!res.ok) throw new Error(`Checkfront HTTP ${res.status}`)
  const value = (await res.json()) as T
  if (cache.size > 1000) cache.clear()
  cache.set(path, { at: Date.now(), value })
  return value
}

/** "Fri Aug 14 2026 - Sun Aug 16 2026", or "Fri Aug 14, 2026" for one day. */
export function parseDates(s: string): [string, string] | null {
  const days = s.split(' - ').map(p => Date.parse(`${p.replace(/,/g, '')} UTC`))
  if (days.some(Number.isNaN)) return null
  const iso = days.map(d => new Date(d).toISOString().slice(0, 10))
  return [iso[0], iso[iso.length - 1]]
}

/** "#007 - Creekside Serviced RV Site - Power" becomes "Site 7". */
export function spotName(name: string): string {
  const n = name.match(/^#0*(\d+)/)
  return n ? `Site ${n[1]}` : name.split(' - ')[0].replace(/\(.*?\)/g, '').trim()
}

export async function checkfrontDay(day: string): Promise<CfStay[]> {
  const page = (n: number) => get<{ request: { pages?: number }; 'booking/index'?: Record<string, Row> }>(
    `booking?start_date=${addDays(day, -LOOK_BACK_DAYS)}&end_date=${day}&limit=250&page=${n}`, 60_000)
  const first = await page(1)
  const rest = await Promise.all(Array.from({ length: Math.min((first.request.pages ?? 1) - 1, 11) }, (_, i) => page(i + 2)))
  const rows = [first, ...rest].flatMap(p => Object.values(p['booking/index'] ?? {})).flatMap(r => {
    const d = parseDates(r.date_desc)
    return d && !DEAD.has(r.status_id) && d[0] <= day && d[1] >= day ? [{ r, from: d[0], to: d[1] }] : []
  })
  const out: CfStay[] = []
  const queue = [...rows]
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let x = queue.shift(); x; x = queue.shift()) {
      const { r, from, to } = x
      // The list has no phone or site number. Without the details, the row still shows.
      const b = await get<{ booking: { customer_phone?: string; amount_due?: string; items?: Record<string, { name: string }> } }>(`booking/${r.booking_id}`, 300_000)
        .then(d => d.booking).catch(() => null)
      out.push({
        code: r.code, name: r.customer_name, phone: b?.customer_phone ?? '', from, to, dayOnly: from === to, status: r.status_name,
        spot: Object.values(b?.items ?? {}).map(i => spotName(i.name)).join(', ') || r.summary,
        balance: Math.round(Number(b?.amount_due ?? Number(r.total) - Number(r.paid_total)) * 100), url: `${HOST}/booking/${encodeURIComponent(r.code)}`,
      })
    }
  }))
  return out
}

export interface CfBooking {
  id: string; status_id: string; customer_name: string; customer_email?: string; customer_phone?: string
  total: string; amount_paid: string; start_date: number
  /** The first day, from the words in Checkfront's own list. */
  arrives?: string
  items?: Record<string, { id: number | string; name: string; qty: string | number; start_date: number; end_date: number }>
}
type Index = { request: { pages?: number }; 'booking/index'?: Record<string, Row> }

/** Every live booking that ends after `today`, with its details. All or an error: a copy with holes is worse than none. */
export async function checkfrontAhead(today: string): Promise<CfBooking[]> {
  const page = (n: number) => get<Index>(`booking?start_date=${addDays(today, -60)}&end_date=${addDays(today, 1100)}&limit=250&page=${n}`, 0)
  const first = await page(1)
  const rest = await Promise.all(Array.from({ length: (first.request.pages ?? 1) - 1 }, (_, i) => page(i + 2)))
  const queue = [first, ...rest].flatMap(p => Object.values(p['booking/index'] ?? {})).filter(r => {
    const d = parseDates(r.date_desc)
    return !DEAD.has(r.status_id) && (!d || d[1] >= today)
  })
  const out: CfBooking[] = []
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let r = queue.shift(); r; r = queue.shift()) out.push({ ...(await get<{ booking: CfBooking }>(`booking/${r.booking_id}`, 0)).booking, arrives: parseDates(r.date_desc)?.[0] })
  }))
  return out
}

/** The coming stays of one guest who proved their address. Checkfront filters, and we check each row again. */
export async function checkfrontFor(email: string, today: string): Promise<CfBooking[]> {
  const index = await get<Index>(`booking?customer_email=${encodeURIComponent(email)}&start_date=${addDays(today, -60)}&end_date=${addDays(today, 1100)}&limit=50`, 60_000)
  const rows = Object.values(index['booking/index'] ?? {}).filter(r => !DEAD.has(r.status_id)).slice(0, 20)
  const all = await Promise.all(rows.map(r => get<{ booking: CfBooking }>(`booking/${r.booking_id}`, 60_000).then(d => d.booking)))
  return all.filter(b => b.customer_email?.toLowerCase() === email.toLowerCase())
}

/** One booking by its public code, or null. For a guest who types the code. */
export async function checkfrontByCode(code: string): Promise<CfBooking | null> {
  const b = (await get<{ booking?: CfBooking }>(`booking/${encodeURIComponent(code)}`, 120_000).catch(err => {
    if (/HTTP 40[04]/.test(String(err))) return { booking: undefined }
    throw err
  })).booking
  return b && b.id?.toUpperCase() === code && !DEAD.has(b.status_id) ? b : null
}
