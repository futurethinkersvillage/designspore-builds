import { NextResponse } from 'next/server'
import { settle } from '@/lib/booking/reserve'
import { getSession, paymentsMode, verifyWebhook } from '@/lib/pay/stripe'

export const dynamic = 'force-dynamic'

/**
 * Covers the guest who pays and closes the window. Without STRIPE_WEBHOOK_SECRET
 * the sweep does the same job, up to 41 minutes later.
 */
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  if (paymentsMode() === 'off' || !secret) return NextResponse.json({ error: 'not configured' }, { status: 404 })
  const payload = await request.text()
  if (!verifyWebhook(payload, request.headers.get('stripe-signature'), secret)) {
    return NextResponse.json({ error: 'bad signature' }, { status: 400 })
  }
  const event = JSON.parse(payload)
  const id = event?.data?.object?.id
  // The same Stripe account takes other payments. Those have no reservation.
  const about = event?.data?.object?.metadata ?? {}
  if (event?.type !== 'checkout.session.completed' || !(about.reservation_id || about.membership_id) || typeof id !== 'string') {
    return NextResponse.json({ ignored: true })
  }
  try {
    await settle(await getSession(id))
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[stripe] webhook failed:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'try again' }, { status: 500 })
  }
}
