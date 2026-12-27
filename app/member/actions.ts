'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { currentGuest, enterGuest, leaveGuest, safePath, sendGuestLink } from '@/lib/members/auth'
import { buyAnnual } from '@/lib/members/buy'
import { limiter } from '@/lib/ratelimit'

const tooMany = limiter(6)
export async function askGuestLink(f: FormData) {
  const next = safePath(String(f.get('next') ?? ''))
  if (tooMany({ headers: headers() })) redirect(`/member/sign-in?wait=1&next=${encodeURIComponent(next)}`)
  // Not awaited, so the time to answer says nothing about the address.
  void sendGuestLink(String(f.get('email') ?? ''), next).catch(err => console.error('[member] sign-in mail failed:', err instanceof Error ? err.message : err))
  redirect('/member/sign-in?sent=1')
}
export async function enterGuestAction(f: FormData) {
  const next = await enterGuest(String(f.get('t') ?? ''))
  redirect(next ?? '/member/sign-in?old=1')
}
export async function guestSignOut() { await leaveGuest(); redirect('/member/sign-in') }

const tooManyBuys = limiter(8)
export async function joinAction(f: FormData) {
  const plan = f.get('plan') === 'household' ? 'household' : 'individual'
  const guest = await currentGuest()
  if (!guest) redirect(`/member/sign-in?next=${encodeURIComponent('/membership')}`)
  let to = '/membership?problem=1'
  if (!tooManyBuys({ headers: headers() })) {
    try {
      const r = await buyAnnual(guest, plan)
      to = r === 'have' ? '/member' : r === 'closed' ? '/membership' : r.url
    } catch (err) { console.error('[member] purchase failed:', err instanceof Error ? err.message : err) }
  }
  redirect(to)
}
