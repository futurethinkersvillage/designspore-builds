import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { readGuest } from '@/lib/booking/guest'
import { loadChoice } from '@/lib/booking/load'
import { HOLD_COOKIE } from '@/lib/booking/ours'
import { amounts, createHold, releaseHold } from '@/lib/booking/reserve'
import { LedgerError } from '@/lib/engine/ledger'
import { currentGuest } from '@/lib/members/auth'
import { offerFor, takeOffer } from '@/lib/members/offer'
import { limiter } from '@/lib/ratelimit'
import { HOLD_MINUTES, paymentsMode, siteUrl } from '@/lib/pay/stripe'

export const dynamic = 'force-dynamic'

const tooMany = limiter(8)
const no = (status: number, error: string, more = {}) => NextResponse.json({ error, ...more }, { status })
const GONE = 'That spot was just taken. Go back and choose a different one.'
const OFFLINE = 'We could not start the payment. You were not charged. Try again in a minute, or call (250) 674-0009.'

/** Holds the spot and answers with the address of Stripe's payment page. */
export async function POST(request: Request) {
  if (paymentsMode() === 'off') return no(404, 'Online payment is not open.')
  if (tooMany(request)) return no(429, 'Too many tries. Wait a few minutes, or call (250) 674-0009.')
  const b = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!b || typeof b.slug !== 'string' || typeof b.query !== 'string') return no(400, 'The form was empty.')

  try {
    // Someone who came back from the payment page starts over on their own hold.
    const mine = cookies().get(HOLD_COOKIE)?.value
    if (mine && (await releaseHold(mine)).result === 'paid' && b.again !== true) {
      return no(409, 'You already paid for a stay in this browser.', { paid: `/booking/${mine}` })
    }
    const q = Object.fromEntries(new URLSearchParams(b.query))
    const found = await loadChoice(b.slug, q)
    if (!found) return no(404, 'We do not know that stay.')
    if (found.problem === 'offline') return no(503, OFFLINE)
    if (found.problem) return no(409, GONE)
    const who = await currentGuest()
    const c = { ...found, member: who ? takeOffer(await offerFor(who.id, found.cat.slug, found.from, found.to), q) : undefined }
    const g = readGuest(b, c.cat.sites.length > 0)
    if ('error' in g) return no(400, g.error)
    if (amounts(c).total !== b.total) return no(409, 'The price changed. Load the page again to see the new total.')

    const hold = await createHold(c, g.guest, `/book/${c.cat.slug}/review?${b.query}`)
    if (hold === 'offline') return no(503, OFFLINE)
    if (hold === 'gone') return no(409, GONE)
    const res = NextResponse.json({ url: hold.url })
    res.cookies.set(HOLD_COOKIE, hold.token, {
      httpOnly: true, sameSite: 'lax', secure: siteUrl().startsWith('https'), path: '/', maxAge: HOLD_MINUTES * 60,
    })
    return res
  } catch (err) {
    // The balance was spent in another window between the page and the button.
    if (err instanceof LedgerError) return no(409, 'Your credits or free nights changed. Load the page again to see the new total.')
    console.error('[checkout] failed:', err instanceof Error ? err.message : err)
    return no(502, OFFLINE)
  }
}
