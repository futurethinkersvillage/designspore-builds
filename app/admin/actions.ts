'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { canManage, canRefund, enter, leave, requireStaff, sendSignInLink } from '@/lib/admin/auth'
import * as desk from '@/lib/admin/desk'
import * as members from '@/lib/admin/members'
import { leaveCheckfront, returnToCheckfront } from '@/lib/admin/switch'
import * as calendar from '@/lib/calendar'
import * as guide from '@/lib/guest/guide'
import { seeArrival } from '@/lib/guest/pass'
import { answer } from '@/lib/guest/requests'
import { isBucket } from '@/lib/members/wallet'
import { saveSetting, setting } from '@/lib/settings'
import { getStock } from '@/lib/booking/checkfront'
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
    await desk.move(s.id, id, site, async (from, to) => (await getStock(from, to, true))?.site(site)?.status === 'open')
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
    const c = await loadChoice(str(f, 'slug'), Object.fromEntries(q), true)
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

// ------------------------------------------------- members, prices, settings ---

async function requireManager() {
  const s = await requireStaff()
  if (!canManage(s)) redirect(say('/admin', 'problem', 'Only a manager can do that.'))
  return s
}
const person = (id: string) => `/admin/members/${encodeURIComponent(id)}`

export async function addMemberAction(f: FormData) {
  const s = await requireManager()
  let to = say('/admin/members', 'problem', 'That did not work. Nothing was changed. Try again.')
  try {
    const [from, until] = [str(f, 'from'), str(f, 'to')]
    if (!isIsoDate(from) || (until && !isIsoDate(until))) throw new desk.DeskError('Check the dates.')
    const id = await members.addMember(s.id, { email: str(f, 'email').trim(), name: str(f, 'name'), phone: str(f, 'phone'), tier: str(f, 'tier'), plan: str(f, 'plan'), from, to: until || null })
    to = say(person(id), 'ok', 'The membership is added. The member can sign in with this email address.')
  } catch (err) {
    if (err instanceof desk.DeskError) to = say('/admin/members', 'problem', err.message)
    else console.error('[desk] add member failed:', err instanceof Error ? err.message : err)
  }
  redirect(to)
}
export async function endMembershipAction(f: FormData) {
  const s = await requireManager()
  await run(person(str(f, 'guest')), 'The membership is ended. Credits and free nights stay in the account.', async () => {
    if (f.get('sure') !== 'on') throw new desk.DeskError('Tick the box to confirm.')
    await members.endMembership(s.id, str(f, 'membership'))
  })
}
export async function issueAction(f: FormData) {
  const s = await requireManager(); const year = Number(str(f, 'year'))
  await run(person(str(f, 'guest')), `The ${year} season is added.`, async () => { await members.issueSeason(s.id, str(f, 'membership'), year) })
}
export async function balanceAction(f: FormData) {
  const s = await requireStaff(); const add = str(f, 'way') === 'add'; const bucket = str(f, 'bucket')
  await run(person(str(f, 'guest')), add ? 'Added.' : 'Used. The new balance is below.', async () => {
    if (add && !canManage(s)) throw new desk.DeskError('Only a manager can add credits.')
    if (!isBucket(bucket)) throw new desk.DeskError('Choose what to change.')
    const amount = bucket === 'credits_general' ? cents(str(f, 'amount')) : Number(str(f, 'amount'))
    await members.changeBalance(s.id, { guestId: str(f, 'guest'), bucket, year: Number(str(f, 'year')), amount, add, reason: str(f, 'reason'), once: str(f, 'once') })
  })
}

export async function priceAction(f: FormData) {
  const s = await requireManager()
  await run('/admin/prices', 'The price is saved.', () => members.setPrice(s.id, Number(str(f, 'item')), cents(str(f, 'price'))))
}
export async function periodAction(f: FormData) {
  const s = await requireManager()
  await run('/admin/prices', 'The special price is saved.', async () => {
    const [from, to] = [str(f, 'from'), str(f, 'to')]
    if (!isIsoDate(from) || !isIsoDate(to)) throw new desk.DeskError('Choose both dates.')
    await members.addPeriod(s.id, Number(str(f, 'item')), from, to, cents(str(f, 'price')))
  })
}
export async function removePeriodAction(f: FormData) {
  const s = await requireManager()
  await run('/admin/prices', 'The special price is removed.', () => members.removePeriod(s.id, str(f, 'id')))
}

export async function annualAction(f: FormData) {
  const s = await requireManager()
  await run('/admin/settings', 'The membership offer is saved.', async () => {
    const percent = Number(str(f, 'percent')); const individual = cents(str(f, 'individual')); const household = cents(str(f, 'household'))
    if (!(percent >= 0 && percent <= 50)) throw new desk.DeskError('The discount must be from 0 to 50 percent.')
    if (!(individual > 0) || !(household > 0)) throw new desk.DeskError('Type both prices.')
    const on = f.get('on') === 'on'
    if (on && percent === 0) throw new desk.DeskError('Type the discount before you show the offer.')
    await saveSetting(s.id, 'annual', { on, individual, household, percent })
  })
}
export async function opensAction(f: FormData) {
  const s = await requireManager()
  await run('/admin/settings', 'The opening day is saved.', async () => {
    const year = str(f, 'year'); const day = str(f, 'day')
    if (!/^20\d\d$/.test(year)) throw new desk.DeskError('Choose the season.')
    if (day && !isIsoDate(day)) throw new desk.DeskError('Check the date.')
    if (day && day.slice(0, 4) > year) throw new desk.DeskError('The opening day must be before the season ends.')
    const all = { ...(await setting('opens')) }
    if (day) all[year] = day; else delete all[year]
    await saveSetting(s.id, 'opens', all)
  })
}

export async function leaveCheckfrontAction(f: FormData) {
  const s = await requireManager()
  await run('/admin/switch', 'Done. This site now has all the stays, and uses its own prices and calendar.', async () => {
    if (s.role !== 'owner') throw new desk.DeskError('Only an owner can do this.')
    if (f.get('closed') !== 'on') throw new desk.DeskError('First close online sales in Checkfront. Then tick the box.')
    await leaveCheckfront(s.id)
  })
}
export async function returnToCheckfrontAction(f: FormData) {
  const s = await requireManager()
  await run('/admin/switch', 'This site uses Checkfront again. Open online sales there.', async () => {
    if (s.role !== 'owner') throw new desk.DeskError('Only an owner can do this.')
    if (f.get('sure') !== 'on') throw new desk.DeskError('Tick the box to confirm.')
    await returnToCheckfront(s.id)
  })
}

// ---------------------------------------------------------------- guests ---
export async function seenAction(f: FormData) {
  const s = await requireStaff()
  await run('/admin', 'Thank you.', () => seeArrival(s.id, str(f, 'id')))
}
export async function answerAction(f: FormData) {
  const s = await requireStaff(); const done = str(f, 'no') !== '1'
  await run('/admin', done ? 'The request is done.' : 'The guest sees that we cannot do it.', () => answer(s.id, str(f, 'id'), { done, reply: str(f, 'reply'), bill: f.get('bill') === 'on' }))
}
export async function noticeAction(f: FormData) {
  const s = await requireStaff(); const [title, from, to] = [str(f, 'title').trim(), str(f, 'from'), str(f, 'to')]
  await run('/admin/notices', 'Guests see the notice on its days.', async () => {
    if (!title || !isIsoDate(from) || (to && !isIsoDate(to))) throw new desk.DeskError('Type a title and the first day.')
    if (to && to < from) throw new desk.DeskError('The last day must not be before the first day.')
    await guide.addNotice(s.id, { title, body: str(f, 'body'), urgent: f.get('urgent') === 'on', from, to: to || null })
  })
}
export async function endNoticeAction(f: FormData) {
  await requireStaff()
  await run('/admin/notices', 'Guests do not see it now.', () => guide.endNotice(str(f, 'id')))
}
export async function sectionAction(f: FormData) {
  const s = await requireStaff()
  await run('/admin/notices', 'The guide is changed.', async () => {
    if (str(f, 'remove') === '1') return guide.removeSection(str(f, 'id'))
    if (!str(f, 'title').trim() || !str(f, 'body').trim()) throw new desk.DeskError('Type a title and a text.')
    await guide.saveSection(s.id, { id: str(f, 'id'), title: str(f, 'title'), body: str(f, 'body'), sort: Number(str(f, 'sort')) || 0 })
  })
}
export async function addCalendarAction(f: FormData) {
  const s = await requireManager()
  await run('/admin/calendars', 'The calendar is added. Copy our address into the other site.', async () => { await calendar.addCalendar(s.id, { unit: str(f, 'unit'), name: str(f, 'name'), url: str(f, 'url') }) })
}
export async function removeCalendarAction(f: FormData) {
  await requireManager()
  await run('/admin/calendars', 'The calendar is removed. Its closed dates are open again.', () => calendar.removeCalendar(str(f, 'id')))
}
export async function readCalendarsAction() {
  await requireManager()
  await run('/admin/calendars', 'We read all calendars.', async () => { for (const c of await calendar.loadCalendars()) if (c.url) await calendar.pull({ id: c.id, url: c.url }) })
}
