import { NextResponse } from 'next/server'
import { releaseHold } from '@/lib/booking/reserve'
import { paymentsMode, siteUrl } from '@/lib/pay/stripe'

export const dynamic = 'force-dynamic'

/** Where Stripe sends a guest who presses Back. Frees the site and returns to the review page. */
export async function GET(request: Request) {
  if (paymentsMode() === 'off') return NextResponse.redirect(new URL('/book', request.url))
  const token = new URL(request.url).searchParams.get('t') ?? ''
  try {
    const { result, returnPath } = await releaseHold(token)
    return NextResponse.redirect(`${siteUrl()}${result === 'paid' ? `/booking/${encodeURIComponent(token)}` : returnPath}`)
  } catch (err) {
    console.error('[booking] release failed:', err instanceof Error ? err.message : err)
    return NextResponse.redirect(`${siteUrl()}/book`)
  }
}
