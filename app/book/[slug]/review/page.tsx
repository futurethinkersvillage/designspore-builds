import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { reserveUrl } from '@/lib/booking/checkfront'
import { loadChoice } from '@/lib/booking/load'
import { POLICY, amounts, balanceDue, dollars } from '@/lib/booking/reserve'
import { longDate } from '@/lib/booking/season'
import { paymentsMode } from '@/lib/pay/stripe'
import { money, shortDate, tripQuery, type Query } from '@/lib/booking/trip'
import { currentGuest } from '@/lib/members/auth'
import { annualOffer } from '@/lib/members/buy'
import { offerFor, takeOffer, type Member, type Offer } from '@/lib/members/offer'
import PayForm from '@/components/booking/PayForm'
import Problem from '@/components/booking/Problem'
import Steps from '@/components/booking/Steps'
import TestBanner from '@/components/booking/TestBanner'
import TripBar from '@/components/booking/TripBar'

export const metadata: Metadata = { title: 'Review Your Stay', robots: { index: false } }

export default async function ReviewPage({ params, searchParams }: { params: { slug: string }; searchParams: Query }) {
  const c = await loadChoice(params.slug, searchParams)
  if (!c) notFound()
  const { cat, trip, option, site, animals } = c
  const back = `/book/${cat.slug}?${tripQuery(trip, { site })}`

  let body: React.ReactNode
  if (c.problem) body = <Problem kind={c.problem} back={back} opens={'opens' in c ? c.opens : undefined} />
  else {
    const pay = paymentsMode() !== 'off'
    // Checkfront knows nothing about members, so their rate counts only when guests pay here.
    const who = pay ? await currentGuest() : null
    const offer = who ? await offerFor(who.id, cat.slug, c.from, c.to) : null
    const member = offer ? takeOffer(offer, searchParams) : undefined
    const annual = pay && !offer?.membershipId ? await annualOffer() : null
    const { price: p, total, credits, due, inFull: full } = amounts({ ...c, member })
    const name = site ? `site ${site}` : option.name.toLowerCase()
    const url = reserveUrl(c.from, c.to, [option.item, ...c.extras.map(e => e.item)])
    const chosen = tripQuery(trip, { item: option.item, site, ...animals, extras: c.extras.map(e => `${e.item}:${e.qty}`).join(','), free: member?.freeNights, credits: member?.credits ? 1 : null })
    const extrasHref = `/book/${cat.slug}/extras?${chosen}`
    const add = [p.extraGuests && `${p.extraGuests} extra ${p.extraGuests === 1 ? 'person' : 'people'}`, animals.pets && `${animals.pets} ${animals.pets === 1 ? 'dog' : 'dogs'}`, animals.horses && `${animals.horses} extra ${animals.horses === 1 ? 'horse' : 'horses'}`].filter(Boolean).join(' and ')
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
            {p.nightsOff > 0 && <Row k={`${member!.freeNights} free ${member!.freeNights === 1 ? 'night' : 'nights'}`} v={`−${money(p.nightsOff)}`} />}
            {p.memberOff > 0 && <Row k={`${offer!.label}, ${offer!.percent}% off`} v={`−${money(p.memberOff)}`} />}
            {p.guestFee > 0 && <Row k={`${p.extraGuests} extra ${p.extraGuests === 1 ? 'guest' : 'guests'}`} v={money(p.guestFee)} />}
            {p.petFee > 0 && <Row k={`${animals.pets} ${animals.pets === 1 ? 'dog' : 'dogs'}`} v={money(p.petFee)} />}
            {p.horseFee > 0 && <Row k={`${animals.horses} extra ${animals.horses === 1 ? 'horse' : 'horses'}`} v={money(p.horseFee)} />}
            {c.extras.map(e => <Row key={e.item} k={`${e.qty} × ${e.name}`} v={money(e.qty * e.price)} />)}
            <Row k="GST (5%)" v={`$${p.gst.toFixed(2)}`} />
            <div className="flex justify-between gap-4 py-4 text-lg font-semibold"><dt>Total</dt><dd>${p.total.toFixed(2)}</dd></div>
            {credits > 0 && <><Row k="From your credits" v={`−${dollars(credits)}`} /><Row k="Left to pay" v={dollars(total - credits)} /></>}
          </dl>
          <p className="mt-6"><Link href={extrasHref} className="font-body text-sm underline underline-offset-4 text-parchment/80 hover:text-parchment">Change extras</Link></p>
          {offer && member && <UseBalance offer={offer} member={member} query={chosen} />}
          {annual?.on && (
            <p className="mt-8 rounded-lg border border-parchment/20 p-5 font-body text-parchment/90 max-w-prose">
              Members pay {money(Math.round(p.stay * annual.percent) / 100)} less for this stay. <Link href="/membership" className="underline underline-offset-4">See the annual membership</Link>{!who && <>, or <Link href={`/member/sign-in?next=${encodeURIComponent(`/book/${cat.slug}/review?${chosen}`)}`} className="underline underline-offset-4">sign in</Link> if you have one</>}.
            </p>
          )}
        </div>

        {pay ? (
          <section aria-labelledby="pay" className="rounded-lg bg-parchment text-bark p-6 md:p-7 font-body">
            <h2 id="pay" className="font-display text-2xl mb-5">Reserve and pay</h2>
            <PayForm slug={cat.slug} query={chosen} total={total} dueText={dollars(due)} policy={POLICY} rv={cat.sites.length > 0}
              known={who ?? undefined} nothingDue={due === 0}
              restText={full || due === total - credits ? null : `This is half. The other ${dollars(total - credits - due)} is due by ${longDate(balanceDue(c.from))}.`} />
          </section>
        ) : (
        <section aria-labelledby="next" className="rounded-lg bg-parchment text-bark p-6 md:p-7 font-body">
          <h2 id="next" className="font-display text-2xl mb-4">Finish on our reservation page</h2>
          <ol className="list-decimal pl-5 space-y-3 text-base leading-relaxed">
            <li>Your dates are already filled in, and you see only the items you chose.</li>
            <li>Select <strong>{name}</strong>{c.extras.length > 0 && <> and add <strong>{c.extras.map(e => e.name.toLowerCase()).join(', ')}</strong></>}.{add && ` Add ${add}.`}</li>
            <li>{full ? 'Pay in full, because you arrive in less than 30 days.' : 'Pay a 50% deposit. The rest is due 30 days before you arrive.'}</li>
          </ol>
          <a href={url} className="btn-ember w-full justify-center mt-6 min-h-[52px] text-base">Go to reservation page</a>
          <p className="text-sm text-bark/80 mt-4">Your stay is not reserved until you finish there. Cancel 30 days or more before you arrive for a refund, less the card fee.</p>
          <p className="text-sm text-bark/80 mt-3">Do you want help? Call <a href="tel:+12506740009" className="underline underline-offset-4">(250) 674-0009</a>.</p>
        </section>
        )}
      </div>
    )
  }

  return (
    <>
      <TestBanner />
      <TripBar key={tripQuery(trip)} trip={trip} action={`/book/${cat.slug}`} />
      <div className="container-content py-8 md:py-12"><Steps now="Review" />{body}</div>
    </>
  )
}

function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between gap-4 py-3"><dt className="text-parchment/80">{k}</dt><dd className="text-right">{v}</dd></div>
}

/** Free nights and credits. A plain form, so the server always works out the new price. */
function UseBalance({ offer, member, query }: { offer: Offer; member: Member; query: string }) {
  if (!offer.nights && !offer.credits && !offer.noNights) return null
  const keep = [...new URLSearchParams(query)].filter(([k]) => k !== 'free' && k !== 'credits')
  return (
    <form className="mt-8 rounded-lg border border-parchment/20 p-5 font-body max-w-prose">
      {keep.map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <h2 className="font-display text-xl mb-4">Use what you have</h2>
      {offer.nights > 0 && (
        <label className="flex flex-wrap items-center gap-3 mb-4">Free nights
          <select name="free" defaultValue={member.freeNights} className="on-light min-h-[44px] px-3 rounded bg-parchment text-bark text-base">{Array.from({ length: offer.nights + 1 }, (_, n) => <option key={n} value={n}>{n}</option>)}</select>
        </label>
      )}
      {offer.noNights && <p className="mb-4 text-parchment/85">{offer.noNights === 'long-weekend' ? 'Your membership does not include free nights on a long weekend.' : 'Your free nights are for a different kind of stay.'}</p>}
      {offer.credits > 0 && <label className="flex items-center gap-3 min-h-[44px] mb-2"><input type="checkbox" name="credits" value="1" defaultChecked={member.credits > 0} className="w-5 h-5 accent-rust" />Pay with my credits ({dollars(offer.credits)})</label>}
      {(offer.nights > 0 || offer.credits > 0) && <button className="btn-outline-parchment mt-2">Update the price</button>}
    </form>
  )
}
