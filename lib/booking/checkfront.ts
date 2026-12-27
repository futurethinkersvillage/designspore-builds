import 'server-only'
import type { LiveItem } from './types'
import { stayInSeason } from './season'
import { SITE_ITEMS } from './site-items'
import { paymentsMode } from '@/lib/pay/stripe'
import { setting } from '@/lib/settings'
import { ourStays } from './ours'
import { getOwn } from './own'

/**
 * Live prices and availability from the current reservation system.
 *
 * READ-ONLY. This file sends GET requests to one path, /item, and nothing else.
 * Checkfront stays the system of record until staff switch the console to our
 * own prices. After that, getStock answers from lib/booking/own.ts.
 */
const BASE = 'https://wellsgraygolfresorta.checkfront.com/api/3.0'
const RESERVE = 'https://wellsgraygolfresorta.checkfront.com/reserve/'

export interface Live {
  item: (id: number) => LiveItem | null
  site: (n: number) => LiveItem | null
}

interface RawRate {
  status?: string
  available?: number
  /** The whole stay for one unit, or one of something that is not sold by the night. */
  sub_total?: string | number
  summary?: { price?: { param?: Record<string, string> | unknown[] } }
}

/**
 * What a guest can book. Null when we can't tell: callers must say so, never guess.
 * With payments on, stays sold or held on this site are taken off as well,
 * because Checkfront does not know about them.
 */
export async function getLive(from: string, to: string): Promise<Live | null> {
  if (paymentsMode() === 'off') return getCheckfront(from, to)
  const [live, ours] = await Promise.all([
    getStock(from, to),
    ourStays(from, to).catch(err => { console.error('[booking] own stays lookup failed:', err instanceof Error ? err.message : err); return null }),
  ])
  if (!live || !ours) return null
  return {
    item: id => {
      const l = live.item(id)
      const used = ours.used.get(id) ?? 0
      if (!l || !used || l.left === null) return l
      const left = Math.max(0, l.left - used)
      return { ...l, left, status: left === 0 && l.status === 'open' ? 'full' : l.status }
    },
    site: n => { const l = live.site(n); return l?.status === 'open' && ours.sites.has(n) ? { ...l, status: 'full', left: 0 } : l },
  }
}

/** Has the resort left Checkfront? Never while payments are off: guests could not book at all. */
export const usesOwn = async () => paymentsMode() !== 'off' && (await setting('source')) === 'own'

/** Prices and spots before our own sales are taken off. */
export const getStock = async (from: string, to: string, fresh = false) => (await usesOwn()) ? getOwn(from, to) : getCheckfront(from, to, fresh)

/** Checkfront alone. `fresh` skips the 60 s cache. */
export async function getCheckfront(from: string, to: string, fresh = false): Promise<Live | null> {
  const key = process.env.CHECKFRONT_KEY
  const secret = process.env.CHECKFRONT_SECRET
  if (!key || !secret) return null

  const nights = Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000)
  // Checkfront can stay open past our season (its 2028 winter is not blocked yet).
  const offSeason = !stayInSeason(from, to)
  const url = `${BASE}/item?start_date=${from.replace(/-/g, '')}&end_date=${to.replace(/-/g, '')}`
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Authorization: `Basic ${Buffer.from(`${key}:${secret}`).toString('base64')}` },
      ...(fresh ? { cache: 'no-store' as const } : { next: { revalidate: 60 } }),
      signal: AbortSignal.timeout(9000),
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const body = (await res.json()) as { items?: Record<string, { item_id: number; unlimited?: number; rate?: RawRate }> }
    const map = new Map<number, LiveItem>()
    for (const it of Object.values(body.items ?? {})) {
      const parsed = parseRate(it.rate, Boolean(it.unlimited), nights)
      if (parsed) map.set(Number(it.item_id), offSeason ? { ...parsed, status: 'closed' } : parsed)
    }
    if (map.size === 0) throw new Error('no items returned')
    return {
      item: id => map.get(id) ?? null,
      site: n => map.get(SITE_ITEMS[n]) ?? null,
    }
  } catch (err) {
    console.error('[checkfront] availability lookup failed:', err instanceof Error ? err.message : err)
    return null
  }
}

export function parseRate(rate: RawRate | undefined, unlimited: boolean, nights: number): LiveItem | null {
  if (!rate) return null
  const cents = (n: number) => Math.round(n * 100) / 100
  const total = Number(rate.sub_total ?? 0)
  const param = rate.summary?.price?.param
  const unit = param && !Array.isArray(param) ? Number((param as Record<string, string>).qty?.replace(/[^\d.]/g, '')) : NaN
  const available = Number(rate.available ?? 0)
  const open = rate.status === 'AVAILABLE' && available > 0 && total > 0
  return {
    status: open ? 'open' : rate.status === 'CLOSED' ? 'closed' : 'full',
    left: unlimited ? null : available,
    nightly: cents(total / nights),
    each: cents(unit > 0 ? unit : total),
  }
}

/** The reservation page, with dates and products already filled in. */
export function reserveUrl(from: string, to: string, items: number[]): string {
  return `${RESERVE}?start_date=${from}&end_date=${to}&filter_item_id=${items.join(',')}`
}
