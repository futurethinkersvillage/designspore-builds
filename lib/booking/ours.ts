import 'server-only'
import { query } from '@/lib/db'

export const HOLD_COOKIE = 'wgr_hold'

let lastSweep = 0

/** Stays sold or held on this site that touch [from, to). A guest's own hold does not count against them. */
export async function ourStays(from: string, to: string): Promise<{ sites: Set<number>; used: Map<number, number> }> {
  if (Date.now() - lastSweep > 30_000) {
    lastSweep = Date.now()
    // Imported here because reserve.ts needs live data, which needs this file.
    await (await import('./reserve')).releaseExpired().catch(err => console.error('[booking] sweep failed:', err instanceof Error ? err.message : err))
  }
  let mine: string | null = null
  // Imported here because next/headers does not load outside Next (tests, scripts).
  try { mine = (await import('next/headers')).cookies().get(HOLD_COOKIE)?.value ?? null } catch { /* not in a request */ }
  const rows = await query<{ label: string; product_item: number; numbered: boolean }>(`
    SELECT DISTINCT u.id, u.label, u.product_item, c.picks_specific_unit AS numbered
      FROM reservation_units ru
      JOIN reservations r    ON r.id = ru.reservation_id
      JOIN inventory_units u ON u.id = ru.unit_id
      JOIN unit_categories c ON c.id = u.category_id
     WHERE ru.active AND ru.stay && daterange($1::date, $2::date, '[)')
       AND NOT (r.status = 'held' AND r.access_token IS NOT DISTINCT FROM $3 AND $3::text IS NOT NULL)
    UNION
    SELECT u.id, u.label, u.product_item, c.picks_specific_unit
      FROM unit_blocks b
      JOIN inventory_units u ON u.id = b.unit_id
      JOIN unit_categories c ON c.id = u.category_id
     WHERE b.stay && daterange($1::date, $2::date, '[)')
  `, [from, to, mine])
  const sites = new Set<number>()
  const used = new Map<number, number>()
  for (const r of rows) {
    if (r.numbered) sites.add(Number(r.label))
    used.set(Number(r.product_item), (used.get(Number(r.product_item)) ?? 0) + 1)
  }
  return { sites, used }
}
