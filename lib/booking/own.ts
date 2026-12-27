import 'server-only'
import { query } from '@/lib/db'
import { eachNight } from '@/lib/engine/pricing'
import type { Live } from './checkfront'
import { stayInSeason } from './season'
import type { LiveItem } from './types'

export interface Product { item: number; name: string; kind: 'stay' | 'extra' | 'office'; price: number; stock: number | null }
export interface Period { id: string; item: number; from: string; to: string; price: number }

export const loadProducts = () => query<Product>('SELECT item, name, kind, price_cents::float8 AS price, stock FROM products ORDER BY sort')
export const loadPeriods = (from = '2000-01-01', to = '2100-01-01') =>
  query<Period>(`SELECT id, item, starts_on::text AS "from", ends_on::text AS "to", price_cents::float8 AS price FROM price_periods WHERE starts_on < $2 AND ends_on >= $1 ORDER BY starts_on`, [from, to])

/**
 * Prices and spots from our own database, in the same shape as Checkfront's.
 * Like Checkfront, it does not count stays sold here: getLive takes those off.
 */
export async function getOwn(from: string, to: string): Promise<Live | null> {
  try {
    const [products, periods, units, used] = await Promise.all([
      loadProducts(), loadPeriods(from, to),
      query<{ label: string; item: number; numbered: boolean }>(`SELECT u.label, u.product_item AS item, c.picks_specific_unit AS numbered FROM inventory_units u JOIN unit_categories c ON c.id = u.category_id
         WHERE u.active AND u.product_item IS NOT NULL`),
      query<{ item: number; qty: number }>(`SELECT (e->>'item')::int AS item, SUM((e->>'qty')::int)::int AS qty FROM reservations r, jsonb_array_elements(COALESCE(r.quote_snapshot->'extras', '[]')) e
         WHERE r.status IN ('held','confirmed','checked_in') AND r.arrives_on < $2 AND r.departs_on > $1 AND e ? 'item' GROUP BY 1`, [from, to]),
    ])
    const nights = eachNight(from, to)
    if (!nights.length || !products.length) return null
    const open = stayInSeason(from, to)
    const make = (p: Product): LiveItem => {
      const sum = nights.reduce((s, n) => s + (periods.find(x => x.item === p.item && n >= x.from && n <= x.to)?.price ?? p.price), 0)
      const spots = units.filter(u => u.item === p.item).length
      const left = p.kind === 'stay' ? spots : p.stock === null ? null : Math.max(0, p.stock * nights.length - (used.find(u => u.item === p.item)?.qty ?? 0))
      return { status: !open ? 'closed' : left === 0 ? 'full' : 'open', left, nightly: Math.round(sum / nights.length) / 100, each: p.price / 100 }
    }
    const map = new Map(products.map(p => [p.item, make(p)]))
    const sites = new Map(units.filter(u => u.numbered).map(u => [Number(u.label), u.item]))
    return {
      item: id => map.get(id) ?? null,
      site: n => { const l = map.get(sites.get(n) ?? -1); return l ? { ...l, left: 1, status: open ? 'open' : 'closed' } : null },
    }
  } catch (err) {
    console.error('[booking] own prices failed:', err instanceof Error ? err.message : err)
    return null
  }
}
