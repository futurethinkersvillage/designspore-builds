import 'server-only'
import { createHmac, timingSafeEqual } from 'crypto'

/**
 * Card payments on Stripe's own hosted page, so card numbers never touch this
 * server. PAYMENTS=test needs a test key and PAYMENTS=live a live key; any
 * mismatch keeps payments off and guests finish on Checkfront as before.
 *
 * PAYMENTS=live is the cutover switch. Close online sales in Checkfront FIRST:
 * it does not know about stays that are sold here.
 */
export type PaymentsMode = 'off' | 'test' | 'live'

export function paymentsMode(env: Record<string, string | undefined> = process.env): PaymentsMode {
  const want = env.PAYMENTS
  if ((want !== 'test' && want !== 'live') || !env.DATABASE_URL || !env.SITE_URL) return 'off'
  if (!new RegExp(`^(sk|rk)_${want}_`).test(env.STRIPE_SECRET_KEY ?? '')) return 'off'
  return want
}

export const siteUrl = () => (process.env.SITE_URL ?? '').replace(/\/$/, '')

/** `code` is the HTTP status: 4xx means Stripe refused, so nothing happened. */
export class StripeError extends Error {
  constructor(public code: number, message: string) { super(message) }
}

export interface Session {
  id: string
  url: string | null
  status: 'open' | 'complete' | 'expired'
  payment_status: 'paid' | 'unpaid' | 'no_payment_required'
  amount_total: number
  currency: string
  client_reference_id: string | null
  payment_intent: string | null
  metadata: Record<string, string>
}

async function call<T = Session>(method: 'GET' | 'POST', path: string, form?: Record<string, string>, idempotencyKey?: string): Promise<T> {
  const mode = paymentsMode()
  if (mode === 'off') throw new Error('payments are off')
  const base = (mode === 'test' && process.env.STRIPE_API_BASE) || 'https://api.stripe.com'
  const res = await fetch(`${base}/v1/${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      ...(form ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
    body: form ? new URLSearchParams(form).toString() : undefined,
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
  })
  const body = await res.json().catch(() => null)
  if (!res.ok) throw new StripeError(res.status, `Stripe ${res.status}: ${body?.error?.code ?? body?.error?.type ?? 'unknown'}`)
  return body
}

/** Stripe allows 30 minutes at least. The hold outlives the page by 10. */
export const SESSION_MINUTES = 31
export const HOLD_MINUTES = 41

export function createSession(o: {
  reservationId: string; kind: 'deposit' | 'balance'; cents: number; title: string; detail: string
  email: string; successUrl: string; cancelUrl: string; key: string
}) {
  return call('POST', 'checkout/sessions', {
    mode: 'payment',
    'payment_method_types[0]': 'card',
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'cad',
    'line_items[0][price_data][unit_amount]': String(o.cents),
    'line_items[0][price_data][product_data][name]': o.title,
    'line_items[0][price_data][product_data][description]': o.detail,
    client_reference_id: o.reservationId,
    'metadata[reservation_id]': o.reservationId,
    'metadata[kind]': o.kind,
    'payment_intent_data[metadata][reservation_id]': o.reservationId,
    'payment_intent_data[description]': o.title,
    ...(o.email ? { customer_email: o.email } : {}),
    expires_at: String(Math.floor(Date.now() / 1000) + SESSION_MINUTES * 60),
    success_url: o.successUrl,
    cancel_url: o.cancelUrl,
  }, o.key)
}

export const getSession = (id: string) => call('GET', `checkout/sessions/${encodeURIComponent(id)}`)

/** Closes the payment page. Returns the session as it is after the attempt. */
export async function closeSession(id: string): Promise<Session> {
  const s = await getSession(id)
  if (s.status !== 'open') return s
  try { return await call('POST', `checkout/sessions/${encodeURIComponent(id)}/expire`, {}) } catch { return getSession(id) }
}

export const createRefund = (intent: string, cents: number, key: string) =>
  call<{ id: string; status: string }>('POST', 'refunds', { payment_intent: intent, amount: String(cents) }, key)

/** https://docs.stripe.com/webhooks#verify-manually */
export function verifyWebhook(payload: string, header: string | null, secret: string, now = Date.now()): boolean {
  const parts = (header ?? '').split(',').map(p => p.split('=') as [string, string])
  const t = Number(parts.find(p => p[0] === 't')?.[1])
  if (!t || Math.abs(now / 1000 - t) > 300) return false
  const want = createHmac('sha256', secret).update(`${t}.${payload}`).digest()
  return parts.filter(p => p[0] === 'v1').some(([, v]) => {
    const got = Buffer.from(v ?? '', 'hex')
    return got.length === want.length && timingSafeEqual(got, want)
  })
}
