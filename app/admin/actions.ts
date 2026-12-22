'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { canRefund, enter, leave, requireStaff, sendSignInLink } from '@/lib/admin/auth'
import * as desk from '@/lib/admin/desk'
import { getCheckfront } from '@/lib/booking/checkfront'
import { readGuest } from '@/lib/booking/guest'
import { loadChoice } from '@/lib/booking/load'
import { claimSpot, retryConfirmation } from '@/lib/booking/reserve'
import { isIsoDate } from '@/lib/booking/season'
import { paymentsMode } from '@/lib/pay/stripe'
import { limiter } from '@/lib/ratelimit'

const str = (f: FormData, k: string) => String(f.get(k) ?? '')
const cents = (v: string) => { const n = Number(v.replace(/[$,\s]/g, '')); return v.trim() && Number.isFinite(n) ? Math.round(n * 100) : NaN }
const say = (path: string, kind: 'ok' | 'problem', text: string) => `${path}${path.includes('?') ? '&' : '?'}${kind}=${encodeURIComponent(text)}`

/** Runs one change and goes back to the page with a sentence about it. */
async function run(back: string, done: string, fn: () => Promise<void>): Promise<never> {
  let to = say(back, 'ok', done)
  try { await fn() } catch (err) {
    if (!(err instanceof desk.DeskError)) console.error('[desk]', err instanceof Error ? err.message : err)
    to = say(back, 'problem', err instanceof desk.DeskError ? err.message : 'That did not work. Nothing was changed. Try again.')
  }
  redirect(to)
}

const tooManyLinks = limiter(5)
export async function askForLink(f: FormData) {
  if (tooManyLinks({ headers: headers() })) redirect('/admin/sign-in?wait=1')
  // Not awaited: the time to answer must not show who is on the staff list.
  void sendSignInLink(str(f, 'email')).catch(err => console.error('[desk] sign-in mail failed:', err instanceof Error ? err.message : err))
  redirect('/admin/sign-in?sent=1')
}
export async function enterAction(f: FormData) {
  redirect((await enter(str(f, 't'))) ? '/admin' : '/admin/sign-in?old=1')
}
export async function signOut() { await leave(); redirect('/admin/sign-in') }

const stay = (id: string) => `/admin/stay/${encodeURIComponent(id)}`
const DONE: Record<string, string> = {
  check_in: 'The guest is checked in.', undo_check_in: 'The check-in is undone.', check_out: 'The guest is checked out.',
  undo_check_out: 'The check-out is undone.', no_show: 'Marked as a no-show. The spot is free.',
}

export async function stepAction(f: FormData) {
  const s = await requireStaff(); const id = str(f, 'id'); const a = str(f, 'step')
  await run(stay(id), DONE[a] ?? 'Done.', () => desk.step(s.id, id, a))
}
export async function moveAction(f: FormData) {
  const s = await requireStaff(); const id = str(f, 'id'); const site = Number(str(f, 'site'))
  await run(stay(id), `The stay is now on site ${site}. The price is the same.`, async () => {
    if (!site) throw new desk.DeskError('Choose a site.')
    await desk.move(s.id, id, site, async (from, to) => (await getCheckfront(from, to, true))?.site(site)?.status === 'open')
    await retryConfirmation(id)
  })
}
export async function paymentAction(f: FormData) {
  const s = await requireStaff(); const id = str(f, 'id')
  await run(stay(id), 'The payment is recorded.', () => desk.takePayment(s.id, id, str(f, 'method'), cents(str(f, 'amount')), str(f, 'once')))
}
export async function notesAction(f: FormData) {
  const s = await requireStaff(); const id = str(f, 'id')
  await run(stay(id), 'The notes are saved.', () => desk.saveNotes(s.id, id, str(f, 'notes')))
}
export async function cancelAction(f: FormData) {
  const s = await requireStaff(); const id = str(f, 'id')
  await run(stay(id), 'The stay is cancelled.', async () => {
    const refund = cents(str(f, 'refund') || '0')
    if (refund > 0 && !canRefund(s)) throw new desk.DeskError('Only a manager can give a refund.')
    if (f.get('sure') !== 'on') throw new desk.DeskError('Tick the box to confirm.')
    await desk.cancelStay(s.id, id, refund, f.get('tell') === 'on')
  })
}
export async function refundAgainAction(f: FormData) {
  const s = await requireStaff(); const id = str(f, 'id')
  await run(stay(id), 'We asked Stripe again. See the result below.', async () => {
    if (!canRefund(s)) throw new desk.DeskError('Only a manager can give a refund.')
    await desk.sendRefund(str(f, 'payment'))
  })
}
export async function mailAgainAction(f: FormData) {
  await requireStaff(); const id = str(f, 'id')
  await run(stay(id), 'We sent the mail again. If the warning stays, call the guest.', () => retryConfirmation(id))
}
export async function closeAction(f: FormData) {
  const s = await requireStaff()
  await run('/admin/closed', 'The spot is closed.', async () => {
    const [from, to] = [str(f, 'from'), str(f, 'to')]
    if (!isIsoDate(from) || !isIsoDate(to)) throw new desk.DeskError('Choose both dates.')
    await desk.closeSpot(s.id, str(f, 'unit'), from, to, str(f, 'reason'))
  })
}
export async function openAction(f: FormData) {
  await requireStaff()
  await run('/admin/closed', 'The spot is open again.', () => desk.openSpot(str(f, 'id')))
}

export async function newStayAction(f: FormData) {
  const s = await requireStaff()
  const q = new URLSearchParams()
  for (const k of ['from', 'to', 'guests', 'slug', 'item', 'site', 'pets', 'horses']) if (str(f, k)) q.set(k, str(f, k))
  const back = `/admin/new?${q}`
  let to = say(back, 'problem', 'That did not work. No stay was made. Try again.')
  try {
    if (paymentsMode() === 'off') throw new desk.DeskError('Make this booking in Checkfront for now.')
    const c = await loadChoice(str(f, 'slug'), Object.fromEntries(q))
    if (!c || c.problem) throw new desk.DeskError(c?.problem === 'offline' ? 'We cannot check the dates now. Try again in a minute.' : 'That spot is not free. Choose a different one.')
    // At the desk, only the name and phone are necessary.
    const email = str(f, 'email').trim()
    const g = readGuest({ name: str(f, 'name'), email: email || 'none@example.com', phone: str(f, 'phone'), rig: '', lengthFt: str(f, 'lengthFt'), notes: str(f, 'notes'), agree: true }, c.cat.sites.length > 0)
    if ('error' in g) throw new desk.DeskError(g.error)
    const claim = await claimSpot(c, { ...g.guest, email: email ? g.guest.email : '' }, { by: 'phone', staffId: s.id })
    if (typeof claim === 'string') throw new desk.DeskError('That spot was just taken, or the RV does not fit. Choose a different one.')
    await retryConfirmation(claim.id)
    to = say(stay(claim.id), 'ok', 'The stay is reserved. Now take the payment, or tell the guest to use the link in their mail.')
  } catch (err) {
    if (err instanceof desk.DeskError) to = say(back, 'problem', err.message)
    else console.error('[desk] new stay failed:', err instanceof Error ? err.message : err)
  }
  redirect(to)
}
