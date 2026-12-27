import 'server-only'
import { query } from '@/lib/db'
import { paymentsMode } from '@/lib/pay/stripe'
import { setting } from '@/lib/settings'

export const TIERS = {
  annual: 'Annual Member',
  founding_cabin_max: 'Founder Cabin Max',
  founding_cabin: 'Founder Cabin',
  founding_rv: 'Founder RV',
  staff: 'Staff',
} as const
export type Tier = keyof typeof TIERS
export const isTier = (v: string): v is Tier => v in TIERS
/** Linked to shares. Only staff can add these: there must never be a page that sells them. */
export const isFounding = (t: Tier) => t.startsWith('founding')

export interface Membership { id: string; tier: Tier; plan: string | null; from: string; to: string | null; status: string; test: boolean }
const COLUMNS = `id, tier, plan, starts_on::text AS "from", ends_on::text AS "to", status, test`

export const allMemberships = (guestId: string) =>
  query<Membership>(`SELECT ${COLUMNS} FROM memberships WHERE guest_id = $1 AND status <> 'pending' ORDER BY starts_on DESC`, [guestId])

/** The membership that covers one day. A founding one wins. Test purchases count only while testing. */
export async function membershipOn(guestId: string, day: string): Promise<Membership | null> {
  const [m] = await query<Membership>(`SELECT ${COLUMNS} FROM memberships WHERE guest_id = $1 AND status = 'active' AND (NOT test OR $3)
     AND starts_on <= $2 AND (ends_on IS NULL OR ends_on > $2) ORDER BY equity_linked DESC, starts_on LIMIT 1`, [guestId, day, paymentsMode() !== 'live'])
  return m ?? null
}

export interface Perk { kind: string; percent: number; daysEarly: number; amount: number; bucket: string | null; slug: string | null }
export async function perksOf(tier: Tier): Promise<Perk[]> {
  if (tier === 'annual') {
    const a = await setting('annual')
    return a.percent > 0 ? [{ kind: 'rate_discount', percent: a.percent, daysEarly: 0, amount: 0, bucket: null, slug: null }] : []
  }
  return query<Perk>(`SELECT p.kind, COALESCE(p.percent_off, 0)::float8 AS percent, COALESCE(p.days_early, 0) AS "daysEarly", COALESCE(p.amount, 0) AS amount, p.account_type AS bucket, c.slug
     FROM perks p LEFT JOIN unit_categories c ON c.id = p.category_id WHERE p.tier = $1 AND p.active`, [tier])
}

/** The nights before a BC holiday Monday (Friday to Sunday), and the weekend that touches Canada Day. In the middle of a week it makes no long weekend. */
export function isLongWeekendNight(day: string): boolean {
  const y = Number(day.slice(0, 4))
  const at = (m: number, d: number) => new Date(Date.UTC(y, m - 1, d))
  const monday = (m: number, d: number) => { const x = at(m, d); x.setUTCDate(x.getUTCDate() + ((8 - x.getUTCDay()) % 7)); return x }
  // Victoria Day is the Monday before May 25; then BC Day, Labour Day and Thanksgiving.
  const mondays = [monday(5, 18), monday(8, 1), monday(9, 1), monday(10, 8)]
  const canada = at(7, 1)
  const t = Date.parse(day + 'T00:00:00Z')
  const near = (d: Date, before: number, after: number) => t >= d.getTime() - before * 864e5 && t < d.getTime() + after * 864e5
  if (mondays.some(m => near(m, 3, 0))) return true
  const w = canada.getUTCDay()
  if (w === 1) return near(canada, 3, 0)
  if (w === 5) return near(canada, 1, 2)
  // On a weekend, the day off is the Monday after it.
  if (w === 6) return near(canada, 1, 2)
  if (w === 0) return near(canada, 2, 1)
  return false
}
