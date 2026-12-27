import 'server-only'
import { query, transaction } from '@/lib/db'
import { applyPercent } from '@/lib/engine/money'
import { sendMail, staffInbox } from '@/lib/mail'
import { createSession, getSession, paymentsMode, siteUrl, type Session } from '@/lib/pay/stripe'
import { setting } from '@/lib/settings'
import { longDate, resortToday } from '@/lib/booking/season'
import { GST } from '@/lib/booking/catalog'
import type { SignedIn } from './auth'

/**
 * The annual membership: rates and perks for a year, no shares. It is the only
 * membership with a price on this site. Founding tiers are never sold online.
 */
export const PLANS = { individual: 'Individual', household: 'Household' } as const
export type Plan = keyof typeof PLANS

export async function annualOffer() {
  const a = await setting('annual')
  const withTax = (c: number) => c + applyPercent(c, GST * 100)
  // Without a discount there is nothing to sell yet.
  return { ...a, on: a.on && a.percent > 0 && a.individual > 0, total: { individual: withTax(a.individual), household: withTax(a.household) } }
}

const nextYear = (d: string) => { const y = Number(d.slice(0, 4)) + 1; return d.slice(5) === '02-29' ? `${y}-03-01` : `${y}${d.slice(4)}` }

/** Starts a purchase. Answers with Stripe's page, or a reason why not. */
export async function buyAnnual(guest: SignedIn, plan: Plan, today = resortToday()): Promise<{ url: string } | 'closed' | 'have'> {
  const offer = await annualOffer()
  if (!offer.on || paymentsMode() === 'off') return 'closed'
  const test = paymentsMode() !== 'live'
  const [now] = await query<{ to: string | null; soon: boolean }>(`SELECT ends_on::text AS "to", ends_on <= $2::date + 60 AS soon FROM memberships
     WHERE guest_id = $1 AND status = 'active' AND test = $3 AND (ends_on IS NULL OR ends_on > $2) ORDER BY ends_on DESC NULLS FIRST LIMIT 1`, [guest.id, today, test])
  if (now && !now.soon) return 'have'
  const from = now?.to ?? today
  const cents = offer.total[plan]
  const [m] = await query<{ id: string }>(`INSERT INTO memberships (guest_id, tier, plan, price_cents, starts_on, ends_on, status, test) VALUES ($1, 'annual', $2, $3, $4, $5, 'pending', $6) RETURNING id`,
    [guest.id, plan, cents, from, nextYear(from), test])
  const s = await createSession({
    ref: m.id, about: 'membership', kind: 'membership', cents, email: guest.email, key: `membership:${m.id}`,
    title: `Annual Membership, ${PLANS[plan]}`, detail: `Wells Gray Resort, ${longDate(from)} to ${longDate(nextYear(from))}. GST is included.`,
    successUrl: `${siteUrl()}/member?joined=${m.id}`, cancelUrl: `${siteUrl()}/membership`,
  })
  await query('UPDATE memberships SET stripe_session_id = $2 WHERE id = $1', [m.id, s.id])
  if (!s.url) throw new Error('Stripe returned no payment page')
  return { url: s.url }
}

/** Turns a paid purchase into a membership, once. */
export async function settleMembership(s: Session): Promise<void> {
  const id = s.client_reference_id
  if (s.payment_status !== 'paid' || !id || s.metadata.membership_id !== id || s.currency !== 'cad') throw new Error(`session ${s.id} does not match a membership`)
  const fresh = await transaction(async q => {
    const [m] = await q(`SELECT m.guest_id, m.plan, m.starts_on::text AS a, m.ends_on::text AS b, g.email::text AS email FROM memberships m JOIN guests g ON g.id = m.guest_id WHERE m.id = $1 FOR UPDATE OF m`, [id])
    if (!m) throw new Error(`no membership for session ${s.id}`)
    const added = await q(`INSERT INTO payments (membership_id, guest_id, method, amount_cents, status, stripe_payment_intent, idempotency_key) VALUES ($1, $2, 'card', $3, 'succeeded', $4, $5)
      ON CONFLICT (idempotency_key) DO NOTHING RETURNING id`, [id, m.guest_id, s.amount_total, s.payment_intent, `stripe:${s.id}`])
    if (!added.length) return null
    await q(`UPDATE memberships SET status = 'active' WHERE id = $1 AND status = 'pending'`, [id])
    return m
  })
  if (!fresh) return
  const tag = paymentsMode() === 'live' ? '' : '[TEST] '
  const facts = [`Membership: Annual, ${PLANS[fresh.plan as Plan]}`, `From: ${longDate(String(fresh.a))}`, `To: ${longDate(String(fresh.b))}`, `Paid: $${(s.amount_total / 100).toFixed(2)} with GST`]
  const send = (to: string, subject: string, text: string[]) => sendMail({ to, subject: tag + subject, text: text.join('\n'), replyTo: staffInbox() })
    .catch(err => console.error('[member] mail failed:', err instanceof Error ? err.message : err))
  await send(process.env.MAIL_ALL_TO ?? String(fresh.email), 'Welcome, member', ['Your annual membership at Wells Gray Golf & RV Resort is active.', '', ...facts, '', `Sign in to book at the member rate: ${siteUrl()}/member`, '', 'It does not renew by itself.'])
  await send(staffInbox(), `New member: ${fresh.email}`, facts)
}

/** Called when the guest comes back from Stripe, in case the webhook is late or absent. */
export async function checkPurchases(guestId: string): Promise<void> {
  if (paymentsMode() === 'off') return
  const open = await query<{ sid: string }>(`SELECT stripe_session_id AS sid FROM memberships WHERE guest_id = $1 AND status = 'pending' AND stripe_session_id IS NOT NULL
     AND test = $2 AND created_at > now() - interval '3 days' ORDER BY created_at DESC LIMIT 5`, [guestId, paymentsMode() !== 'live'])
  await Promise.all(open.map(async m => {
    const s = await getSession(m.sid)
    if (s.payment_status === 'paid') await settleMembership(s)
  }))
}
