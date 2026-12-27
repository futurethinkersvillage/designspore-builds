import Link from 'next/link'
import { redirect } from 'next/navigation'
import Notice from '@/components/booking/Notice'
import TestBanner from '@/components/booking/TestBanner'
import { longDate, resortToday } from '@/lib/booking/season'
import { PHONE, PHONE_HREF } from '@/lib/contact'
import { currentGuest } from '@/lib/members/auth'
import { annualOffer, checkPurchases } from '@/lib/members/buy'
import { TIERS, allMemberships, membershipOn, perksOf } from '@/lib/members/membership'
import { guestStays, type GuestStay } from '@/lib/members/stays'
import { BUCKETS, amountText, balances, history } from '@/lib/members/wallet'
import { paymentsMode } from '@/lib/pay/stripe'
import { guestSignOut } from './actions'

export default async function MemberHome({ searchParams }: { searchParams: { joined?: string } }) {
  const g = await currentGuest()
  if (!g) redirect('/member/sign-in')
  await checkPurchases(g.id).catch(err => console.error('[member] purchase check failed:', err instanceof Error ? err.message : err))
  const today = resortToday()
  const [now, all, wallet, lines, stays, offer] = await Promise.all([membershipOn(g.id, today), allMemberships(g.id), balances(g.id), history(g.id, 20), guestStays(g.id, g.email), annualOffer()])
  // A founding membership can start with the next season, so show one that is still to come.
  const m = now ?? all.filter(x => x.status === 'active' && x.from > today && (!x.test || paymentsMode() !== 'live')).at(-1) ?? null
  const percents = m ? (await perksOf(m.tier)).filter(p => p.kind === 'rate_discount').map(p => p.percent) : []
  const held = wallet.filter(b => b.amount > 0 || b.year !== null)
  return (
    <>
      <TestBanner />
      <div className="container-content py-12 md:py-16 font-body">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div><h1 className="heading-h2">{g.name ? `Hello, ${g.name.split(' ')[0]}` : 'Your account'}</h1><p className="mt-2 text-parchment/80 break-all">{g.email}</p></div>
          <form action={guestSignOut}><button className="min-h-[44px] text-sm underline underline-offset-4">Sign out</button></form>
        </div>
        {searchParams.joined && now?.tier === 'annual' && <div className="mb-10"><Notice title="Welcome, member">Your membership is active. Your member rate shows when you book.</Notice></div>}
        <div className="grid lg:grid-cols-[1fr_24rem] gap-10 lg:gap-16 items-start">
          <div>
            <h2 className="font-display text-2xl mb-4">Your stays</h2>
            {stays.missing && <p role="alert" className="mb-4 rounded border border-ember/60 bg-ember/10 p-4">We cannot load all of your stays now. Try again in a minute.</p>}
            {stays.coming.length === 0 ? <p className="text-parchment/85">You have no stay reserved with this email address. <Link href="/book" className="underline underline-offset-4">See what is free</Link>.</p> : <StayList list={stays.coming} />}
            {stays.past.length > 0 && <><h3 className="font-display text-xl mt-10 mb-4">Before</h3><StayList list={stays.past.slice(0, 8)} past /></>}
            <p className="text-sm text-parchment/80 mt-6">To change or cancel a stay, call <a href={PHONE_HREF} className="underline underline-offset-4 whitespace-nowrap">{PHONE}</a>.</p>
          </div>
          <div className="space-y-6">
            <section className="rounded-lg bg-parchment text-bark p-6 md:p-7">
              <h2 className="text-base text-bark/80">Membership</h2>
              {m ? (
                <><p className="font-display text-2xl mt-1">{TIERS[m.tier]}</p>
                  <p className="mt-2">{m.from > today ? `Starts ${longDate(m.from)}.` : m.to ? `Until ${longDate(m.to)}.` : 'For as long as you hold your shares.'}</p>
                  {percents.length > 0 && <p className="mt-2">You pay {Math.max(...percents)}% less for {m.tier === 'annual' ? 'your nights' : 'nights on some stays'}. Book while you are signed in.</p>}</>
              ) : (
                <><p className="font-display text-2xl mt-1">Guest</p>{offer.on && <p className="mt-2"><Link href="/membership" className="underline underline-offset-4">Members pay {offer.percent}% less for every night</Link></p>}</>
              )}
            </section>
            {held.length > 0 && (
              <section className="rounded-lg border border-parchment/20 p-6 md:p-7">
                <h2 className="font-display text-xl mb-3">Your balances</h2>
                <dl className="divide-y divide-parchment/15">{held.map(b => <div key={`${b.bucket}${b.year}`} className="flex justify-between gap-4 py-2.5"><dt className="text-parchment/80">{BUCKETS[b.bucket].name}{b.year && `, ${b.year}`}</dt><dd className="font-semibold">{amountText(b.bucket, b.amount)}</dd></div>)}</dl>
                <p className="text-sm text-parchment/80 mt-3">You can use free nights and credits when you book. For golf and sauna, tell the office.</p>
                {lines.length > 0 && <details className="mt-4"><summary className="cursor-pointer min-h-[44px] flex items-center underline underline-offset-4">Every change</summary><ul className="divide-y divide-parchment/15 text-sm">{lines.map((l, i) => <li key={i} className="py-2.5 flex justify-between gap-4"><span className="text-parchment/85">{l.at}, {l.text}</span><span className="shrink-0">{l.amount > 0 ? '+' : '−'}{amountText(l.bucket, Math.abs(l.amount))}</span></li>)}</ul></details>}
              </section>
            )}
          </div>
        </div>
      </div>
    </>
  )
}

function StayList({ list, past = false }: { list: GuestStay[]; past?: boolean }) {
  return (
    <ul className="divide-y divide-parchment/15 border-y border-parchment/15">{list.map(s => (
      <li key={s.code} className="py-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div><p className="font-semibold">{s.spot}</p><p className="text-parchment/80">{longDate(s.from)} to {longDate(s.to)}</p><p className="text-sm text-parchment/75">{s.code}{!past && s.balance > 0 && `, $${(s.balance / 100).toFixed(2)} still to pay`}</p></div>
        {past ? s.again && <Link href={s.again} className="btn-outline-parchment">Book it again</Link> : s.href && <Link href={s.href} className="btn-outline-parchment">Open</Link>}
      </li>
    ))}</ul>
  )
}
