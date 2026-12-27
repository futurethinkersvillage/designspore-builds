import 'server-only'
import { query, transaction } from '@/lib/db'
import { LedgerError } from '@/lib/engine/ledger'
import { TIERS, allMemberships, isFounding, isTier, perksOf, type Membership, type Tier } from '@/lib/members/membership'
import { BUCKETS, amountText, balances, give, history, spend, type Balance, type Bucket, type Line, type Q } from '@/lib/members/wallet'
import { DeskError } from './desk'

const isId = (s: string) => /^[0-9a-f-]{36}$/.test(s)
const audit = (q: Q, staffId: string, action: string, guestId: string, after: unknown) =>
  q(`INSERT INTO audit_log (actor_staff, action, entity, entity_id, after) VALUES ($1, $2, 'guest', $3, $4)`, [staffId, action, guestId, JSON.stringify(after)])

export interface Person { id: string; name: string; email: string; phone: string; tier: Tier | null }
/** With no text: every member. With text: any guest. */
export function findPeople(text: string): Promise<Person[]> {
  const t = text.trim()
  return query<Person>(`SELECT g.id, COALESCE(NULLIF(concat_ws(' ', g.first_name, g.last_name), ''), g.email::text, 'No name') AS name, COALESCE(g.email::text, '') AS email, COALESCE(g.phone, '') AS phone,
      (SELECT tier FROM memberships m WHERE m.guest_id = g.id AND m.status = 'active' AND NOT m.test AND (m.ends_on IS NULL OR m.ends_on > CURRENT_DATE) ORDER BY m.equity_linked DESC LIMIT 1) AS tier
    FROM guests g
   WHERE CASE WHEN $1 = '' THEN EXISTS (SELECT 1 FROM memberships m WHERE m.guest_id = g.id AND m.status = 'active' AND NOT m.test AND (m.ends_on IS NULL OR m.ends_on > CURRENT_DATE))
         ELSE concat_ws(' ', g.first_name, g.last_name) ILIKE $2 OR g.email::text ILIKE $2 OR (length($3) >= 4 AND regexp_replace(COALESCE(g.phone, ''), '\\D', '', 'g') LIKE '%' || $3 || '%') END
   ORDER BY name LIMIT 60`, [t, `%${t.replace(/[\\%_]/g, '\\$&')}%`, t.replace(/\D/g, '')])
}

export interface MemberDetail {
  person: Person; memberships: (Membership & { issued: number[] })[]; wallet: Balance[]; lines: Line[]
  stays: { id: string; code: string; from: string; to: string; status: string }[]
}
export async function loadMember(id: string): Promise<MemberDetail | null> {
  if (!isId(id)) return null
  const [person] = await query<Person>(`SELECT id, COALESCE(NULLIF(concat_ws(' ', first_name, last_name), ''), email::text, 'No name') AS name, COALESCE(email::text, '') AS email, COALESCE(phone, '') AS phone, NULL AS tier FROM guests WHERE id = $1`, [id])
  if (!person) return null
  const [ms, wallet, lines, stays, issued] = await Promise.all([
    allMemberships(id), balances(id), history(id),
    query<MemberDetail['stays'][number]>(`SELECT id, code, arrives_on::text AS "from", departs_on::text AS "to", status FROM reservations WHERE guest_id = $1 AND channel <> 'checkfront_migration' AND status NOT IN ('held','expired') ORDER BY arrives_on DESC LIMIT 20`, [id]),
    query<{ ref: string; year: number }>(`SELECT DISTINCT t.ref_id AS ref, a.membership_year AS year FROM ledger_transactions t JOIN ledger_entries e ON e.transaction_id = t.id JOIN ledger_accounts a ON a.id = e.account_id
       WHERE t.ref_type = 'membership' AND a.guest_id = $1 AND a.membership_year IS NOT NULL`, [id]),
  ])
  return { person, wallet, lines, stays, memberships: ms.map(m => ({ ...m, issued: issued.filter(i => i.ref === m.id).map(i => i.year).sort() })) }
}

export async function addMember(staffId: string, o: { email: string; name: string; phone: string; tier: string; plan: string; from: string; to: string | null }): Promise<string> {
  if (!isTier(o.tier)) throw new DeskError('Choose a membership.')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(o.email)) throw new DeskError('Check the email address. The member signs in with it.')
  if (!o.name.trim()) throw new DeskError('Type the name.')
  if (!isFounding(o.tier) && !o.to) throw new DeskError('Choose the last day of this membership.')
  if (o.to && o.to <= o.from) throw new DeskError('The last day must be after the first day.')
  const [first, ...rest] = o.name.trim().slice(0, 100).split(/\s+/)
  return transaction(async q => {
    const [g] = await q(`INSERT INTO guests (email, first_name, last_name, phone) VALUES ($1, $2, $3, $4)
      ON CONFLICT (email) DO UPDATE SET first_name = $2, last_name = $3, phone = COALESCE($4, guests.phone), updated_at = now() RETURNING id`, [o.email.trim().toLowerCase(), first, rest.join(' ') || null, o.phone.trim() || null])
    const [has] = await q(`SELECT 1 FROM memberships WHERE guest_id = $1 AND tier = $2 AND status = 'active' AND NOT test AND (ends_on IS NULL OR ends_on > $3)`, [g.id, o.tier, o.from])
    if (has) throw new DeskError('This person already has that membership.')
    const [m] = await q(`INSERT INTO memberships (guest_id, tier, plan, equity_linked, provisioned_by, starts_on, ends_on) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [g.id, o.tier, o.tier === 'annual' ? (o.plan === 'household' ? 'household' : 'individual') : null, isFounding(o.tier as Tier), staffId, o.from, o.to])
    await audit(q, staffId, 'add_membership', String(g.id), { membership: m.id, tier: o.tier })
    return String(g.id)
  })
}

export async function endMembership(staffId: string, membershipId: string): Promise<void> {
  if (!isId(membershipId)) throw new DeskError('We cannot find that membership.')
  await transaction(async q => {
    const [m] = await q(`UPDATE memberships SET status = 'cancelled' WHERE id = $1 AND status = 'active' RETURNING guest_id, tier`, [membershipId])
    if (!m) throw new DeskError('That membership is not active.')
    await audit(q, staffId, 'end_membership', String(m.guest_id), { membership: membershipId, tier: m.tier })
  })
}

/** Gives a member what their tier includes for one season. A second press adds nothing. */
export async function issueSeason(staffId: string, membershipId: string, year: number): Promise<string> {
  const [m] = isId(membershipId) ? await query<{ guest_id: string; tier: Tier; from: number; to: number | null }>(`SELECT guest_id, tier, extract(year FROM starts_on)::int AS "from", extract(year FROM ends_on)::int AS "to" FROM memberships WHERE id = $1 AND status = 'active'`, [membershipId]) : []
  if (!m) throw new DeskError('That membership is not active.')
  if (!Number.isInteger(year) || year < m.from || (m.to !== null && year > m.to)) throw new DeskError(`This membership does not cover the ${year} season.`)
  const parts = (await perksOf(m.tier)).filter(p => p.kind === 'entitlement' && p.bucket && p.amount > 0)
  if (!parts.length) throw new DeskError(`${TIERS[m.tier]} has no free nights or rounds to give.`)
  // Nights for several kinds of stay are one balance, so the same bucket counts once.
  const byBucket = new Map(parts.map(p => [p.bucket as Bucket, p.amount]))
  const given = await transaction(async q => {
    let any = false
    for (const [bucket, amount] of byBucket) {
      any = (await give(q, { guestId: m.guest_id, bucket, year, amount, text: `${TIERS[m.tier]}, ${year} season`, key: `issue:${membershipId}:${bucket}:${year}`, staffId, ref: { type: 'membership', id: membershipId } })) || any
    }
    if (any) await audit(q, staffId, 'issue_season', m.guest_id, { membership: membershipId, year })
    return any
  })
  if (!given) throw new DeskError(`This member already has the ${year} season.`)
  return m.guest_id
}

/** Adds to or takes from one balance by hand, with a reason. */
export async function changeBalance(staffId: string, o: { guestId: string; bucket: Bucket; year: number; amount: number; add: boolean; reason: string; once: string }): Promise<string> {
  if (!isId(o.guestId)) throw new DeskError('We cannot find that person.')
  if (!Number.isInteger(o.amount) || o.amount <= 0) throw new DeskError('Type an amount above 0.')
  if (!o.reason.trim()) throw new DeskError(o.add ? 'Write why you add this.' : 'Write what it is for.')
  const change = { guestId: o.guestId, bucket: o.bucket, year: o.year, amount: o.amount, text: o.reason.trim().slice(0, 200), key: `desk:${o.once}`, staffId, ref: undefined }
  try {
    await transaction(async q => {
      if (await (o.add ? give(q, change) : spend(q, change))) await audit(q, staffId, o.add ? 'add_credits' : 'use_credits', o.guestId, { bucket: o.bucket, amount: o.amount, reason: change.text })
    })
  } catch (err) {
    if (err instanceof LedgerError) throw new DeskError(`There is not enough. ${BUCKETS[o.bucket].name}: ${amountText(o.bucket, (await balances(o.guestId)).find(b => b.bucket === o.bucket && (b.year === null || b.year === o.year))?.amount ?? 0)}.`)
    throw err
  }
  return amountText(o.bucket, o.amount)
}

// ----------------------------------------------------------------- prices ---

export async function setPrice(staffId: string, item: number, cents: number): Promise<void> {
  if (!(cents > 0 && cents <= 500_000)) throw new DeskError('Type a price above 0.')
  await transaction(async q => {
    const [old] = await q('SELECT price_cents FROM products WHERE item = $1 FOR UPDATE', [item])
    if (!old) throw new DeskError('We do not know that product.')
    await q('UPDATE products SET price_cents = $2 WHERE item = $1', [item, cents])
    await q(`INSERT INTO audit_log (actor_staff, action, entity, before, after) VALUES ($1, 'price', 'product', $2, $3)`, [staffId, JSON.stringify({ item, cents: Number(old.price_cents) }), JSON.stringify({ item, cents })])
  })
}
export async function addPeriod(staffId: string, item: number, from: string, to: string, cents: number): Promise<void> {
  if (!(cents > 0 && cents <= 500_000)) throw new DeskError('Type a price above 0.')
  if (to < from) throw new DeskError('The last night must not be before the first night.')
  try {
    await transaction(async q => {
      await q('INSERT INTO price_periods (item, starts_on, ends_on, price_cents) VALUES ($1, $2, $3, $4)', [item, from, to, cents])
      await q(`INSERT INTO audit_log (actor_staff, action, entity, after) VALUES ($1, 'price_period', 'product', $2)`, [staffId, JSON.stringify({ item, from, to, cents })])
    })
  } catch (err) {
    const code = (err as { code?: string }).code
    if (code === '23P01') throw new DeskError('There is already a special price for some of these nights. Remove it first.')
    if (code === '23503') throw new DeskError('We do not know that product.')
    throw err
  }
}
export async function removePeriod(staffId: string, id: string): Promise<void> {
  if (!isId(id)) return
  await transaction(async q => {
    const [p] = await q('DELETE FROM price_periods WHERE id = $1 RETURNING item, starts_on::text AS a, ends_on::text AS b, price_cents', [id])
    if (p) await q(`INSERT INTO audit_log (actor_staff, action, entity, before) VALUES ($1, 'price_period_removed', 'product', $2)`, [staffId, JSON.stringify(p)])
  })
}
