import 'server-only'
import { query } from '@/lib/db'
import { LedgerError, issue, redeem, refund, type Account, type Denomination, type Transaction } from '@/lib/engine/ledger'

/**
 * The stored side of the credit ledger. The rules live in lib/engine/ledger.ts;
 * this file finds the accounts, locks them, and writes the entries.
 * Every write runs inside the caller's transaction, so money and stay move together.
 */
export type Q = (text: string, params?: unknown[]) => Promise<Record<string, unknown>[]>
export type Bucket = 'credits_general' | 'entitlement_nights' | 'entitlement_golf' | 'entitlement_sauna' | 'entitlement_guest_nights'

export const BUCKETS: Record<Bucket, { unit: Denomination; name: string; one: string; many: string }> = {
  credits_general: { unit: 'cents', name: 'Credits', one: '', many: '' },
  entitlement_nights: { unit: 'nights', name: 'Free nights', one: 'night', many: 'nights' },
  entitlement_golf: { unit: 'rounds', name: 'Golf', one: 'round', many: 'rounds' },
  entitlement_sauna: { unit: 'sessions', name: 'Sauna', one: 'session', many: 'sessions' },
  entitlement_guest_nights: { unit: 'nights', name: 'Friends and family nights', one: 'night', many: 'nights' },
}
export const isBucket = (v: string): v is Bucket => v in BUCKETS
export const amountText = (b: Bucket, n: number) => b === 'credits_general' ? `$${(n / 100).toFixed(2)}` : `${n} ${Math.abs(n) === 1 ? BUCKETS[b].one : BUCKETS[b].many}`

export interface Change {
  guestId: string; bucket: Bucket; year: number | null; amount: number; text: string
  /** The same key never counts twice. */
  key: string
  staffId?: string | null
  ref?: { type: NonNullable<Transaction['refType']>; id: string }
}

/** The guest's account, locked until the transaction ends, so two spends cannot both see the last credit. */
async function account(q: Q, c: Pick<Change, 'guestId' | 'bucket' | 'year'>): Promise<Account> {
  const year = c.bucket === 'credits_general' ? null : c.year
  if (c.bucket !== 'credits_general' && !year) throw new LedgerError('a season is needed for this balance')
  const unit = BUCKETS[c.bucket].unit
  const find = () => q(`SELECT id FROM ledger_accounts WHERE guest_id = $1 AND account_type = $2 AND membership_year IS NOT DISTINCT FROM $3::int FOR UPDATE`, [c.guestId, c.bucket, year])
  let [a] = await find()
  if (!a) {
    await q(`INSERT INTO ledger_accounts (guest_id, account_type, denomination, membership_year, expires_at)
      VALUES ($1, $2, $3, $4::int, CASE WHEN $4::int IS NULL THEN NULL ELSE make_timestamptz($4::int + 1, 1, 1, 0, 0, 0, 'America/Vancouver') END) ON CONFLICT DO NOTHING`, [c.guestId, c.bucket, unit, year])
    ;[a] = await find()
  }
  return { id: String(a.id), accountType: c.bucket, denomination: unit }
}

async function house(q: Q, type: 'house_issuance' | 'house_redemption', unit: Denomination): Promise<Account> {
  const [h] = await q('SELECT id FROM ledger_accounts WHERE guest_id IS NULL AND account_type = $1 AND denomination = $2', [type, unit])
  return { id: String(h.id), accountType: type, denomination: unit }
}

const balance = async (q: Q, accountId: string) =>
  Number((await q('SELECT COALESCE(SUM(amount), 0) AS n FROM ledger_entries WHERE account_id = $1', [accountId]))[0].n)

async function post(q: Q, tx: Transaction, staffId?: string | null): Promise<void> {
  const [t] = await q(`INSERT INTO ledger_transactions (description, reason, ref_type, ref_id, idempotency_key, created_by) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [tx.description, tx.reason, tx.refType ?? null, tx.refId ?? null, tx.idempotencyKey, staffId ?? null])
  for (const e of tx.entries) await q('INSERT INTO ledger_entries (transaction_id, account_id, amount) VALUES ($1, $2, $3)', [t.id, e.accountId, e.amount])
}
const seen = async (q: Q, key: string) => (await q('SELECT 1 FROM ledger_transactions WHERE idempotency_key = $1', [key])).length > 0
const common = (c: Change) => ({ amount: c.amount, description: c.text, idempotencyKey: c.key, refType: c.ref?.type, refId: c.ref?.id })

/** Adds to a balance. `back` = something spent before comes back. */
export async function give(q: Q, c: Change, back = false): Promise<boolean> {
  const to = await account(q, c)
  if (await seen(q, c.key)) return false
  const from = await house(q, back ? 'house_redemption' : 'house_issuance', to.denomination)
  await post(q, (back ? refund : issue)({ toAccount: to, houseAccount: from, ...common(c) }), c.staffId)
  return true
}

/** Takes from a balance. Throws LedgerError when there is not enough. */
export async function spend(q: Q, c: Change): Promise<boolean> {
  const from = await account(q, c)
  if (await seen(q, c.key)) return false
  await post(q, redeem({ fromAccount: from, houseAccount: await house(q, 'house_redemption', from.denomination), currentBalance: await balance(q, from.id), ...common(c) }), c.staffId)
  return true
}

export interface Balance { bucket: Bucket; year: number | null; amount: number }
export const balances = async (guestId: string): Promise<Balance[]> =>
  (await query<{ bucket: Bucket; year: number | null; amount: string }>(`SELECT account_type AS bucket, membership_year AS year, balance AS amount FROM ledger_balances
     WHERE guest_id = $1 AND (expires_at IS NULL OR expires_at > now()) ORDER BY membership_year NULLS FIRST, account_type`, [guestId]))
    .map(b => ({ ...b, amount: Number(b.amount) }))
export const balanceIn = (list: Balance[], bucket: Bucket, year: number | null = null) => list.find(b => b.bucket === bucket && b.year === year)?.amount ?? 0

export interface Line { at: string; text: string; bucket: Bucket; year: number | null; amount: number; by: string | null }
export const history = async (guestId: string, limit = 60): Promise<Line[]> =>
  (await query<Line>(`SELECT to_char(t.occurred_at AT TIME ZONE 'America/Vancouver', 'YYYY-MM-DD') AS at, t.description AS text, a.account_type AS bucket, a.membership_year AS year, e.amount::float8 AS amount, s.name AS by
     FROM ledger_entries e JOIN ledger_accounts a ON a.id = e.account_id JOIN ledger_transactions t ON t.id = e.transaction_id LEFT JOIN staff s ON s.id = t.created_by
    WHERE a.guest_id = $1 ORDER BY t.occurred_at DESC, e.created_at DESC LIMIT $2`, [guestId, limit]))

// ----------------------------------------------- credits and nights on a stay ---

/** Free nights this stay has used and not given back. */
const nightsOut = async (q: Q, stayId: string) =>
  Number((await q(`SELECT -COALESCE(SUM(e.amount), 0) AS n FROM ledger_entries e JOIN ledger_accounts a ON a.id = e.account_id JOIN ledger_transactions t ON t.id = e.transaction_id
     WHERE t.ref_type = 'reservation' AND t.ref_id = $1 AND a.account_type = 'entitlement_nights'`, [stayId]))[0].n)
const turn = async (q: Q, stayId: string) =>
  Number((await q(`SELECT COUNT(*) AS n FROM ledger_transactions WHERE ref_type = 'reservation' AND ref_id = $1`, [stayId]))[0].n)

interface StayRef { id: string; guestId: string; code: string; from: string }

export async function spendNights(q: Q, s: StayRef, nights: number): Promise<void> {
  if (nights > 0 && (await nightsOut(q, s.id)) === 0) {
    await spend(q, { guestId: s.guestId, bucket: 'entitlement_nights', year: Number(s.from.slice(0, 4)), amount: nights, text: `Free nights for ${s.code}`, key: `nights:${s.id}:${await turn(q, s.id)}`, ref: { type: 'reservation', id: s.id } })
  }
}
export async function returnNights(q: Q, s: StayRef, staffId?: string): Promise<number> {
  const n = await nightsOut(q, s.id)
  if (n > 0) await give(q, { guestId: s.guestId, bucket: 'entitlement_nights', year: Number(s.from.slice(0, 4)), amount: n, text: `Free nights back from ${s.code}`, key: `nights-back:${s.id}:${await turn(q, s.id)}`, staffId, ref: { type: 'reservation', id: s.id } }, true)
  return n
}

export async function payWithCredits(q: Q, s: StayRef, cents: number, once: string, staffId?: string): Promise<void> {
  await spend(q, { guestId: s.guestId, bucket: 'credits_general', year: null, amount: cents, text: `Paid for ${s.code}`, key: `credits:${once}`, staffId, ref: { type: 'reservation', id: s.id } })
  await q(`INSERT INTO payments (reservation_id, guest_id, method, amount_cents, status, idempotency_key, recorded_by) VALUES ($1, $2, 'credits', $3, 'succeeded', $4, $5)`,
    [s.id, s.guestId, cents, `credits:${once}`, staffId ?? null])
}

/** A hold that ended: everything the guest spent on it comes back. */
export async function undoStay(q: Q, s: StayRef): Promise<void> {
  const spent = await q(`SELECT p.id, p.amount_cents + COALESCE((SELECT SUM(x.amount_cents) FROM payments x WHERE x.refund_of = p.id), 0) AS remaining
     FROM payments p WHERE p.reservation_id = $1 AND p.method = 'credits' AND p.amount_cents > 0 AND p.status = 'succeeded'`, [s.id])
  for (const p of spent) {
    const cents = Number(p.remaining)
    if (cents <= 0) continue
    const [r] = await q(`INSERT INTO payments (reservation_id, guest_id, method, amount_cents, status, refund_of) VALUES ($1, $2, 'credits', $3, 'succeeded', $4) RETURNING id`, [s.id, s.guestId, -cents, p.id])
    await give(q, { guestId: s.guestId, bucket: 'credits_general', year: null, amount: cents, text: `Credits back from ${s.code}`, key: `credits-back:${r.id}`, ref: { type: 'reservation', id: s.id } }, true)
  }
  await returnNights(q, s)
}
