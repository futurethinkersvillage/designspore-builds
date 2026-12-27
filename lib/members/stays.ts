import 'server-only'
import { query } from '@/lib/db'
import { usesOwn } from '@/lib/booking/checkfront'
import { resortToday } from '@/lib/booking/season'
import { splitBooking } from '@/lib/admin/switch'
import { checkfrontFor } from '@/lib/admin/checkfront-bookings'

export interface GuestStay { code: string; spot: string; from: string; to: string; balance: number; href: string | null; again: string | null }

/** The stays of one signed-in guest: ours, and those still in Checkfront. */
export async function guestStays(guestId: string, email: string): Promise<{ coming: GuestStay[]; past: GuestStay[]; missing: boolean }> {
  const today = resortToday()
  let missing = false
  const [ours, theirs] = await Promise.all([
    query<GuestStay & { total: string; paid: string; slug: string | null; site: string | null; guests: number }>(`SELECT r.code, r.arrives_on::text AS "from", r.departs_on::text AS "to", r.total_cents AS total, r.adults AS guests,
        COALESCE((SELECT SUM(amount_cents) FROM payments p WHERE p.reservation_id = r.id AND p.status = 'succeeded'), 0) AS paid, '/booking/' || r.access_token AS href, r.quote_snapshot->>'category' AS slug,
        r.quote_snapshot->>'requestedSite' AS site, (r.quote_snapshot->>'stay') || CASE WHEN r.quote_snapshot->>'requestedSite' IS NOT NULL THEN ', site ' || u.label ELSE '' END AS spot
      FROM reservations r LEFT JOIN reservation_units ru ON ru.reservation_id = r.id LEFT JOIN inventory_units u ON u.id = ru.unit_id
     WHERE r.guest_id = $1 AND r.status IN ('confirmed','checked_in','checked_out') AND r.channel <> 'checkfront_migration' ORDER BY r.arrives_on`, [guestId]),
    (await usesOwn()) ? [] : checkfrontFor(email, today).catch(err => { missing = true; console.error('[member] Checkfront stays failed:', err instanceof Error ? err.message : err); return [] }),
  ])
  const all: GuestStay[] = [
    ...ours.map(r => ({ code: r.code, spot: r.spot, from: r.from, to: r.to, balance: Math.max(0, Number(r.total) - Number(r.paid)), href: r.href,
      again: r.slug && r.slug !== 'other-spots' ? `/book/${r.slug}?guests=${r.guests}${r.site ? `&site=${r.site}` : ''}` : null })),
    ...theirs.flatMap(b => splitBooking(b).stays).map(s => ({ code: s.code, spot: s.spot, from: s.from, to: s.to, balance: Math.max(0, s.total - s.paid), href: null,
      again: s.category !== 'other-spots' ? `/book/${s.category}${s.label ? `?site=${s.label}` : ''}` : null })),
  ].sort((a, b) => a.from.localeCompare(b.from))
  return { coming: all.filter(s => s.to >= today), past: all.filter(s => s.to < today).reverse(), missing }
}
