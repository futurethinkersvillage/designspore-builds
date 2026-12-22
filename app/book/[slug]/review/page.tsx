import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { reserveUrl } from '@/lib/booking/checkfront'
import { loadChoice } from '@/lib/booking/load'
import { addDays, resortToday } from '@/lib/booking/season'
import { money, priceStay, shortDate, tripQuery, type Query } from '@/lib/booking/trip'
import Problem from '@/components/booking/Problem'
import Steps from '@/components/booking/Steps'
import TripBar from '@/components/booking/TripBar'

export const metadata: Metadata = { title: 'Review Your Stay', robots: { index: false } }

export default async function ReviewPage({ params, searchParams }: { params: { slug: string }; searchParams: Query }) {
  const c = await loadChoice(params.slug, searchParams)
  if (!c) notFound()
  const { cat, trip, option, site } = c
  const back = `/book/${cat.slug}?${tripQuery(trip, { site })}`

  let body: React.ReactNode
  if (c.problem) body = <Problem kind={c.problem} back={back} />
  else {
    const p = priceStay({ slug: cat.slug, nightly: c.nightly, nights: trip.nights, guests: trip.guests, extras: c.extras })
    const full = c.from < addDays(resortToday(), 30)
    const name = site ? `site ${site}` : option.name.toLowerCase()
    const url = reserveUrl(c.from, c.to, [option.item, ...c.extras.map(e => e.item)])
    const extrasHref = `/book/${cat.slug}/extras?${tripQuery(trip, { item: option.item, site, extras: c.extras.map(e => `${e.item}:${e.qty}`).join(',') })}`
    body = (
      <div className="grid lg:grid-cols-[1fr_24rem] gap-10 lg:gap-16 items-start">
        <div>
          <h1 className="heading-h2 mb-6">Review your stay</h1>
          <dl className="font-body divide-y divide-parchment/15 border-y border-parchment/15">
            <Row k="Stay" v={site ? `${option.name}, site ${site}` : option.name} />
            <Row k="Arrive" v={shortDate(c.from)} />
            <Row k="Depart" v={shortDate(c.to)} />
            <Row k="Guests 12+" v={String(trip.guests)} />
            <Row k={`${money(c.nightly)} × ${trip.nights} ${trip.nights === 1 ? 'night' : 'nights'}`} v={money(p.stay)} />
            {p.guestFee > 0 && <Row k={`${p.extraGuests} extra ${p.extraGuests === 1 ? 'guest' : 'guests'}`} v={money(p.guestFee)} />}
            {c.extras.map(e => <Row key={e.item} k={`${e.qty} × ${e.name}`} v={money(e.qty * e.price)} />)}
            <Row k="GST (5%)" v={`$${p.gst.toFixed(2)}`} />
            <div className="flex justify-between gap-4 py-4 text-lg font-semibold"><dt>Total</dt><dd>${p.total.toFixed(2)}</dd></div>
          </dl>
          <p className="font-body text-parchment/80 text-sm mt-4 max-w-prose">Pets and horses have a small nightly fee. You add them on the next page.</p>
          <p className="mt-6"><Link href={extrasHref} className="font-body text-sm underline underline-offset-4 text-parchment/80 hover:text-parchment">Change extras</Link></p>
        </div>

        <section aria-labelledby="next" className="rounded-lg bg-parchment text-bark p-6 md:p-7 font-body">
          <h2 id="next" className="font-display text-2xl mb-4">Finish on our reservation page</h2>
          <ol className="list-decimal pl-5 space-y-3 text-base leading-relaxed">
            <li>Your dates are already filled in, and you see only the items you chose.</li>
            <li>Select <strong>{name}</strong>{c.extras.length > 0 && <> and add <strong>{c.extras.map(e => e.name.toLowerCase()).join(', ')}</strong></>}.{p.extraGuests > 0 && ` Add ${p.extraGuests} extra ${p.extraGuests === 1 ? 'person' : 'people'}.`}</li>
            <li>{full ? 'Pay in full, because you arrive in less than 30 days.' : 'Pay a 50% deposit. The rest is due 30 days before you arrive.'}</li>
          </ol>
          <a href={url} className="btn-ember w-full justify-center mt-6 min-h-[52px] text-base">Go to reservation page</a>
          <p className="text-sm text-bark/80 mt-4">Your stay is not reserved until you finish there. Cancel 30 days or more before you arrive for a full refund.</p>
          <p className="text-sm text-bark/80 mt-3">Do you want help? Call <a href="tel:+12506740009" className="underline underline-offset-4">(250) 674-0009</a>.</p>
        </section>
      </div>
    )
  }

  return (
    <>
      <TripBar key={tripQuery(trip)} trip={trip} action={`/book/${cat.slug}`} />
      <div className="container-content py-8 md:py-12"><Steps now="Review" />{body}</div>
    </>
  )
}

function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between gap-4 py-3"><dt className="text-parchment/80">{k}</dt><dd className="text-right">{v}</dd></div>
}
