import Link from 'next/link'
import { requireStaff } from '@/lib/admin/auth'
import { usesOwn } from '@/lib/booking/checkfront'
import { checkfrontDay } from '@/lib/admin/checkfront-bookings'
import { needsAttention, ourDay } from '@/lib/admin/desk'
import { dollars } from '@/lib/booking/reserve'
import { addDays, isIsoDate, longDate, resortToday } from '@/lib/booking/season'
import { shortDate } from '@/lib/booking/trip'
import { newArrivals } from '@/lib/guest/pass'
import { waiting } from '@/lib/guest/requests'
import { answerAction, seenAction } from './actions'
import SubmitButton from './SubmitButton'
import { Desk, field, one, type Search } from './ui'

interface Row { key: string; href: string; outside: boolean; name: string; phone: string; spot: string; from: string; to: string; dayOnly: boolean; status: string; balance: number }
const STATUS: Record<string, string> = { confirmed: 'Not here yet', checked_in: 'Checked in', checked_out: 'Checked out' }

export default async function Today({ searchParams: q }: { searchParams: Search }) {
  const staff = await requireStaff()
  const today = resortToday()
  const asked = one(q, 'day')
  const day = isIsoDate(asked) ? asked : today
  const left = await usesOwn()
  const [ours, theirs, attention, here, requests] = await Promise.all([
    ourDay(day),
    left ? [] : checkfrontDay(day).catch(err => { console.error('[desk] Checkfront day failed:', err instanceof Error ? err.message : err); return null }),
    needsAttention(), newArrivals(), waiting(),
  ])
  const rows: Row[] = [
    ...ours.map(r => ({ ...r, key: r.id, href: `/admin/stay/${r.id}`, outside: false, dayOnly: false, status: STATUS[r.status] ?? r.status })),
    ...(theirs ?? []).map(r => ({ ...r, key: r.code, href: r.url, outside: true })),
  ].sort((a, b) => a.name.localeCompare(b.name))
  const groups: [string, string, Row[]][] = [
    ['Arriving', 'No one arrives on this day.', rows.filter(r => !r.dayOnly && r.from === day)],
    ['Leaving', 'No one leaves on this day.', rows.filter(r => !r.dayOnly && r.to === day)],
    ['Staying', 'No one else is here on this day.', rows.filter(r => r.from < day && r.to > day)],
    ['Day bookings', '', rows.filter(r => r.dayOnly)],
  ]
  return (
    <Desk staff={staff} q={q}>
      <h1 className="heading-h2">{day === today ? 'Today' : longDate(day)}</h1>
      <p className="mt-1 text-bark/80">{shortDate(day)}</p>
      <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-end gap-3 mt-5 mb-8 [&>a]:justify-center [&>a]:px-3 sm:[&>a]:px-6">
        <Link href={`/admin?day=${addDays(day, -1)}`} className="btn-outline-dark min-h-[48px]">Day before</Link>
        <Link href="/admin" className="btn-outline-dark min-h-[48px]">Today</Link>
        <Link href={`/admin?day=${addDays(day, 1)}`} className="btn-outline-dark min-h-[48px]">Next day</Link>
        <form className="col-span-3 flex gap-2"><input type="date" name="day" defaultValue={day} aria-label="Choose a day" className={field} /><button className="btn-outline-dark min-h-[48px]">Show</button></form>
      </div>
      {!theirs && <p role="alert" className="mb-8 rounded border border-rust bg-rust/10 p-4 font-semibold">We cannot reach Checkfront now, so this list is not complete. Look in Checkfront.</p>}
      {attention.length > 0 && (
        <section className="mb-10 rounded-lg border-2 border-rust bg-white p-5">
          <h2 className="font-display text-xl mb-2">Needs your attention</h2>
          <ul className="divide-y divide-bark/15">{attention.map(r => (
            <li key={r.id} className="py-3"><Link href={`/admin/stay/${r.id}`} className="font-semibold underline underline-offset-4">{r.name}, {r.code}</Link><p className="mt-1">{r.attention}</p></li>
          ))}</ul>
        </section>
      )}
      {here.length > 0 && (
        <section className="mb-10 rounded-lg border border-bark/15 bg-white p-5">
          <h2 className="font-display text-xl mb-2">Guests who told us that they are here</h2>
          <ul className="divide-y divide-bark/15">{here.map(a => (
            <li key={a.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <p>{a.stayId ? <Link href={`/admin/stay/${a.stayId}`} className="font-semibold underline underline-offset-4">{a.name}</Link> : <strong>{a.name}</strong>}, {a.spot}<span className="block text-sm text-bark/80">{a.code} · {a.at}</span></p>
              <form action={seenAction}><input type="hidden" name="id" value={a.id} /><SubmitButton quiet>I saw this</SubmitButton></form>
            </li>
          ))}</ul>
        </section>
      )}
      {requests.length > 0 && (
        <section id="requests" className="mb-10 rounded-lg border border-bark/15 bg-white p-5 scroll-mt-6">
          <h2 className="font-display text-xl mb-2">Requests from guests</h2>
          <ul className="divide-y divide-bark/15">{requests.map(r => (
            <li key={r.id} className="py-4 grid gap-4 md:grid-cols-2">
              <div className="min-w-0">
                <p className="font-semibold">{r.price ? `${r.qty} x ${r.what}, ${dollars(r.price * r.qty)}` : r.what}{r.wanted && `, ${r.wanted}`}</p>
                {r.note && <p className="break-words">{r.note}</p>}
                <p className="text-sm text-bark/80">{r.stayId ? <Link href={`/admin/stay/${r.stayId}`} className="underline underline-offset-4">{r.name}</Link> : r.name}, {r.spot} · {r.code} · {r.at}</p>
              </div>
              <form action={answerAction} className="space-y-3">
                <input type="hidden" name="id" value={r.id} />
                <label className="block"><span className="block text-sm font-semibold mb-1.5">Answer to the guest (optional)</span><input name="reply" maxLength={500} className={field} /></label>
                {r.price !== null && r.stayId && <label className="flex items-center gap-3 min-h-[44px]"><input type="checkbox" name="bill" defaultChecked className="w-5 h-5" /> Put it on the bill, plus GST</label>}
                <div className="flex flex-wrap gap-3"><SubmitButton>Done</SubmitButton><button name="no" value="1" className="btn-outline-dark min-h-[48px]">We cannot do this</button></div>
              </form>
            </li>
          ))}</ul>
        </section>
      )}
      {groups.filter(([, empty, l]) => l.length || empty).map(([title, empty, l]) => (
        <section key={title} className="mb-10">
          <h2 className="font-display text-2xl mb-3">{title} <span className="text-bark/70">({l.length})</span></h2>
          {l.length === 0 ? <p className="text-bark/80">{empty}</p> : (
            <ul className="rounded-lg bg-white border border-bark/15 divide-y divide-bark/15">{l.map(r => <StayRow key={r.key} r={r} />)}</ul>
          )}
        </section>
      ))}
    </Desk>
  )
}

function StayRow({ r }: { r: Row }) {
  return (
    <li className="p-4 md:px-5 grid gap-x-6 gap-y-1 md:grid-cols-[4fr_4fr_4fr_3fr] md:items-center">
      <div>
        <a href={r.href} {...(r.outside ? { target: '_blank', rel: 'noreferrer' } : {})} className="font-semibold underline underline-offset-4 inline-block py-1">{r.name}{r.outside && <span className="sr-only"> (opens Checkfront)</span>}</a>
        {r.phone && <p><a href={`tel:${r.phone.replace(/[^\d+]/g, '')}`} className="text-bark/80 inline-block py-1">{r.phone}</a></p>}
      </div>
      <p>{r.spot}</p>
      <p className="text-bark/80">{r.dayOnly ? 'This day only' : `${shortDate(r.from)} to ${shortDate(r.to)}`}</p>
      <p className="md:text-right">{r.balance > 0 ? <strong className="text-rust">Owes {dollars(r.balance)}</strong> : 'Paid'}<span className="block text-sm text-bark/80">{r.status}{r.outside ? ' · Checkfront' : ''}</span></p>
    </li>
  )
}
