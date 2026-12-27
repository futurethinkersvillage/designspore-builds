import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import SubmitButton from '@/app/admin/SubmitButton'
import BookLayout from '../book/layout'
import TestBanner from '@/components/booking/TestBanner'
import { annualOffer, PLANS, type Plan } from '@/lib/members/buy'
import { NIGHTLY } from '@/lib/rates'
import { paymentsMode } from '@/lib/pay/stripe'
import { joinAction } from '../member/actions'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Annual Membership', description: 'Pay less for every night at Wells Gray Golf & RV Resort, for a full year.' }

const money = (c: number) => `$${c % 100 ? (c / 100).toFixed(2) : c / 100}`
const WHO: Record<Plan, string> = { individual: 'One member', household: 'Two adults, and the children at home' }

export default async function MembershipPage({ searchParams }: { searchParams: { problem?: string } }) {
  const o = await annualOffer()
  if (!o.on) notFound()
  const night = Math.max(...Object.values(NIGHTLY).filter(n => n <= 65)) * 100
  const nights = Math.ceil(o.individual / (night * o.percent / 100))
  const pay = paymentsMode() !== 'off'
  return (
    <BookLayout>
      <TestBanner />
      <div className="container-content py-12 md:py-16 font-body">
        <h1 className="heading-h2 max-w-2xl">Pay {o.percent}% less for every night, all year</h1>
        <p className="body-lead text-parchment/85 mt-4 mb-10 max-w-prose">The annual membership is for guests who come back. On a {money(night)} RV site you save {money(Math.round(night * o.percent / 100))} a night, so an individual membership pays for itself after {nights} nights.</p>
        <div className="grid md:grid-cols-2 gap-6 max-w-4xl">
          {(Object.keys(PLANS) as Plan[]).map(p => (
            <section key={p} className="rounded-lg bg-parchment text-bark p-6 md:p-7">
              <h2 className="font-display text-2xl">{PLANS[p]}</h2>
              <p className="text-bark/80 mt-1">{WHO[p]}</p>
              <p className="mt-5"><span className="font-display text-4xl">{money(o[p])}</span> a year</p>
              <p className="text-sm text-bark/80 mt-1 mb-6">{money(o.total[p])} with GST</p>
              {pay ? <form action={joinAction}><input type="hidden" name="plan" value={p} /><SubmitButton>Join</SubmitButton></form>
                : <a href="/contact" className="btn-ember min-h-[48px] text-base">Ask us to join</a>}
            </section>
          ))}
        </div>
        {searchParams.problem && <p role="alert" className="mt-6">The payment page did not open. You were not charged. Try again in a minute.</p>}
        <h2 className="font-display text-2xl mt-14 mb-4">Good to know</h2>
        <ul className="list-disc pl-5 space-y-2 text-parchment/85 max-w-prose">
          <li>The discount is for the price of the night. Extra guests, dogs, golf and sauna have the normal price.</li>
          <li>It starts on the day you join and ends after one year. It does not renew by itself.</li>
          <li>It is for you only. You cannot give or sell it to someone else.</li>
          <li>It is a membership for guests. It includes no shares, no ownership and no free nights.</li>
        </ul>
      </div>
    </BookLayout>
  )
}
