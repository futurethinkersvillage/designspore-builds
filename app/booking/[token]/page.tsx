import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { LATE, POLICY, balanceDue, dollars, openBooking, retryConfirmation } from '@/lib/booking/reserve'
import { longDate, resortToday } from '@/lib/booking/season'
import { PHONE, PHONE_HREF } from '@/lib/contact'
import { paymentsMode } from '@/lib/pay/stripe'
import Notice from '@/components/booking/Notice'
import TestBanner from '@/components/booking/TestBanner'
import Offline from '@/components/guest/Offline'

export const dynamic = 'force-dynamic'
// The address is the key to this page, so it must not leak to other sites.
export const metadata: Metadata = { title: 'Your Reservation', robots: { index: false }, referrer: 'same-origin' }

export default async function BookingPage({ params, searchParams }: { params: { token: string }; searchParams: { problem?: string } }) {
  if (paymentsMode() === 'off') notFound()
  const b = await openBooking(params.token)
  if (!b) notFound()
  if (b.status === 'confirmed' || b.needsReview) await retryConfirmation(b.id)

  const call = <a href={PHONE_HREF} className="whitespace-nowrap underline underline-offset-4">{PHONE}</a>
  if (b.needsReview) return <Shell><Notice title="We have your payment, and we must check your spot">Your payment arrived after the time limit. We will contact you soon. You can also call {call} and give the code {b.code}.</Notice></Shell>
  if (b.status === 'held') return <Shell><Notice title="Your payment is not complete">We hold your spot for a short time. If you just paid, load this page again in a minute. <a href={`/booking/release?t=${params.token}`} className="underline underline-offset-4">Go back to your stay</a></Notice></Shell>
  if (!['confirmed', 'checked_in', 'checked_out'].includes(b.status)) return <Shell><Notice title="This stay is not reserved">{b.status === 'cancelled' ? 'It was cancelled.' : 'The time to pay ran out, and you were not charged.'} <Link href="/book" className="underline underline-offset-4">Choose your dates again</Link>, or call {call}.</Notice></Shell>

  const due = balanceDue(b.from)
  const rows: [string, string][] = [
    ['Stay', b.quote.requestedSite ? `${b.quote.stay}, site ${b.label}` : b.quote.stay],
    ['Arrive', `${longDate(b.from)}`], ['Depart', `${longDate(b.to)}`], ['Guests 12+', String(b.guests)],
    ...(b.quote.animals.pets ? [['Dogs', String(b.quote.animals.pets)] as [string, string]] : []),
    ...(b.quote.animals.horses ? [['Extra horses', String(b.quote.animals.horses)] as [string, string]] : []),
    ...b.quote.extras.map(e => [e.name, String(e.qty)] as [string, string]),
    ...(b.quote.member?.freeNights ? [['Free nights', String(b.quote.member.freeNights)] as [string, string]] : []),
    ...(b.quote.price?.memberOff ? [['Member rate', `−${dollars(Math.round(b.quote.price.memberOff * 100))}`] as [string, string]] : []),
    ['Total with GST', dollars(b.total)], ...(b.quote.member?.credits ? [['Paid with credits', dollars(b.quote.member.credits)] as [string, string]] : []), ['Paid', dollars(b.paid)],
  ]
  return (
    <Shell>
      <div className="grid lg:grid-cols-[1fr_24rem] gap-10 lg:gap-16 items-start">
        <div>
          <h1 className="heading-h2">Your stay is reserved</h1>
          <p className="body-lead text-parchment/85 mt-3 mb-8 max-w-prose">Thank you, {b.contact.name.split(' ')[0]}. We sent the details to {b.contact.email}.</p>
          <div className="-mt-5 mb-6 min-h-[1.5rem]"><Offline /></div>
          <dl className="font-body divide-y divide-parchment/15 border-y border-parchment/15">
            {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-3"><dt className="text-parchment/80">{k}</dt><dd className="text-right">{v}</dd></div>)}
          </dl>
          <p className="font-body text-parchment/80 text-sm mt-4 max-w-prose">{POLICY} To change or cancel your stay, call {call}.</p>
        </div>
        <section aria-labelledby="code" className="rounded-lg bg-parchment text-bark p-6 md:p-7 font-body">
          <h2 id="code" className="text-base text-bark/80">Reservation code</h2>
          <p className="font-display text-3xl mt-1 mb-5">{b.code}</p>
          {b.balance > 0 ? (
            <>
              <p className="text-base leading-relaxed"><strong>{dollars(b.balance)}</strong> is due {due <= resortToday() ? 'now' : `by ${longDate(due)}`}.</p>
              <form method="post" action="/api/checkout/balance" className="mt-4">
                <input type="hidden" name="token" value={params.token} />
                <button type="submit" className="btn-ember w-full justify-center min-h-[52px] text-base">Pay the balance</button>
              </form>
              {searchParams.problem && <p role="alert" className="text-sm mt-3">The payment page did not open. Wait a minute and try again, or call {call}.</p>}
            </>
          ) : <p className="text-base">Your stay is paid in full.</p>}
          {b.status === 'confirmed' && b.quote.extras.length > 0 && <p className="text-sm text-bark/80 mt-5">We will contact you to set the time for your sauna or golf.</p>}
          <p className="text-sm text-bark/80 mt-5">{LATE}</p>
          <p className="text-sm text-bark/80 mt-3">Phone signal is weak in the valley. Open the map page before you leave Clearwater. After that it works without signal.</p>
          <p className="mt-4"><Link href={`/arrive?code=${encodeURIComponent(b.code)}`} className="btn-outline-dark w-full justify-center min-h-[48px]">{b.quote.requestedSite ? 'My site on the map' : 'Map, and ask the office'}</Link></p>
        </section>
      </div>
    </Shell>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return <><TestBanner /><div className="container-content py-12 md:py-16">{children}</div></>
}
