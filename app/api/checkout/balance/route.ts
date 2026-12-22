import { NextResponse } from 'next/server'
import { balancePage } from '@/lib/booking/reserve'
import { paymentsMode, siteUrl } from '@/lib/pay/stripe'
import { limiter } from '@/lib/ratelimit'

export const dynamic = 'force-dynamic'
const tooMany = limiter(10)

/** A plain form post from the reservation page, so it works without JavaScript. */
export async function POST(request: Request) {
  const token = String((await request.formData().catch(() => null))?.get('token') ?? '')
  const back = `${siteUrl()}/booking/${encodeURIComponent(token)}`
  const go = (url: string) => NextResponse.redirect(url, 303)
  if (paymentsMode() === 'off') return NextResponse.json({ error: 'Online payment is not open.' }, { status: 404 })
  if (tooMany(request)) return go(`${back}?problem=1`)
  try {
    const url = await balancePage(token)
    return go(url && url !== 'paid' ? url : back)
  } catch (err) {
    console.error('[checkout] balance failed:', err instanceof Error ? err.message : err)
    return go(`${back}?problem=1`)
  }
}
