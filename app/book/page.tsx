import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { CATEGORIES, type Category } from '@/lib/booking/catalog'
import { getLive, type Live } from '@/lib/booking/checkfront'
import { firstBookableNight, longDate, resortToday } from '@/lib/booking/season'
import { money, priceStay, readTrip, tripQuery, type Query } from '@/lib/booking/trip'
import { opensLater } from '@/lib/members/offer'
import Notice, { CantCheck, NotOpen } from '@/components/booking/Notice'
import Steps from '@/components/booking/Steps'
import { TrackSearch } from '@/components/Track'
import TripBar from '@/components/booking/TripBar'

export const metadata: Metadata = {
  title: 'Book Your Stay',
  description: 'Live prices and availability for RV sites, tent sites, cabins and the glamping dome at Wells Gray Golf & RV Resort.',
}

interface Row { cat: Category; status: 'open' | 'full' | 'closed' | 'too-many' | 'ask'; from: number | null; left: number | null }

function rowFor(cat: Category, live: Live | null, guests: number): Row {
  if (!live) return { cat, status: 'ask', from: null, left: null }
  const opts = cat.options.map(o => live.item(o.item)).filter(o => o !== null)
  const open = opts.filter(o => o.status === 'open')
  const freeSites = cat.sites.filter(n => live.site(n)?.status === 'open').length
  const left = cat.sites.length ? freeSites : open.some(o => o.left === null) ? null : open.reduce((s, o) => s + (o.left ?? 0), 0)
  const priced = open.length ? open : opts
  const from = priced.length ? Math.min(...priced.map(o => o.nightly)) : null
  const available = open.length > 0 && left !== 0
  const status = !available ? (opts.length && opts.every(o => o.status === 'closed') ? 'closed' : 'full') : guests > cat.maxGuests ? 'too-many' : 'open'
  return { cat, status, from, left }
}

export default async function BookPage({ searchParams }: { searchParams: Query }) {
  const trip = readTrip(searchParams)
  const opens = trip.from ? await opensLater(trip.from) : null
  const live = trip.from && trip.to && !opens ? await getLive(trip.from, trip.to) : null
  const rows = CATEGORIES.map(c => rowFor(c, live, trip.guests))
  const order = { open: 0, ask: 1, 'too-many': 2, full: 3, closed: 4 }
  const sorted = [...rows].sort((a, b) => order[a.status] - order[b.status])
  const allClosed = live !== null && rows.every(r => r.status === 'closed')
  const noneOpen = live !== null && !allClosed && rows.every(r => r.status !== 'open')

  return (
    <>
      <TripBar key={tripQuery(trip)} trip={trip} action="/book" />
      <div className="container-content py-8 md:py-12">
        <Steps now="Stay" />
        <h1 className="heading-h2 mb-8 text-balance">Where would you like to stay?</h1>

        {live && !allClosed && <TrackSearch free={rows.filter(r => r.status === 'open').length} nights={trip.nights} />}
        {opens && <NotOpen day={opens} />}
        {trip.from && !live && !opens && <div className="mb-8"><CantCheck /></div>}
        {allClosed && (
          <Notice title="We are closed on those dates">
            Our season is May 1 to October 10. The next night you can book is{' '}
            {longDate(firstBookableNight(resortToday()))}. Change your dates above to see what is free.
          </Notice>
        )}
        {noneOpen && (
          <div className="mb-8"><Notice title="Everything is booked on those dates">
            Try different dates, or call <a href="tel:+12506740009" className="underline underline-offset-4">(250) 674-0009</a>. Sometimes we can still find a spot.
          </Notice></div>
        )}

        {!allClosed && !opens && (
          <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {sorted.map(r => <Card key={r.cat.slug} row={r} trip={trip} checked={live !== null} />)}
          </ul>
        )}
        <p className="font-body text-parchment/75 text-sm mt-10 max-w-prose">
          Prices do not include 5% GST. They cover two guests. Children under 12 stay free. Extra guests and pets have a small nightly fee.
        </p>
      </div>
    </>
  )
}

function Card({ row, trip, checked }: { row: Row; trip: ReturnType<typeof readTrip>; checked: boolean }) {
  const { cat, status, from, left } = row
  const open = status === 'open' || status === 'ask'
  const total = checked && from !== null ? priceStay({ slug: cat.slug, nightly: from, nights: trip.nights, guests: trip.guests }).subtotal : null
  const body = (
    <>
      <div className="relative aspect-[3/2] overflow-hidden">
        <Image src={cat.photo} alt={cat.photoAlt} fill sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
          className={`object-cover ${open ? 'transition-transform duration-500 group-hover:scale-[1.03]' : 'grayscale opacity-60'}`} />
      </div>
      <div className="p-5 flex flex-col flex-1">
        <h2 className="font-display text-xl">{cat.name}</h2>
        <p className="font-body text-parchment/80 text-sm leading-relaxed mt-2">{cat.blurb}</p>
        <div className="mt-auto pt-5 flex items-end justify-between gap-4 font-body">
          <div>
            {from !== null && <p><span className="font-display text-2xl">{money(from)}</span> <span className="text-sm text-parchment/75">a night</span></p>}
            {status === 'open' && total !== null && <p className="text-sm text-parchment/75">{money(total)} for {trip.nights} {trip.nights === 1 ? 'night' : 'nights'}</p>}
            {status === 'too-many' && <p className="text-sm text-[#F2B48C]">Sleeps up to {cat.maxGuests}</p>}
            {status === 'full' && <p className="text-sm text-[#F2B48C]">Booked on your dates</p>}
            {status === 'closed' && <p className="text-sm text-[#F2B48C]">Closed on your dates</p>}
          </div>
          {status === 'open' && left !== null && left <= 5 && <p className="text-sm text-[#F2B48C] shrink-0">{left === 1 ? 'Last one' : `${left} left`}</p>}
        </div>
      </div>
    </>
  )
  const shell = 'group flex flex-col h-full rounded-lg overflow-hidden border border-parchment/20 bg-parchment/5'
  return (
    <li>
      {open
        ? <Link href={`/book/${cat.slug}?${tripQuery(trip)}`} className={`${shell} hover:border-parchment/50 transition-colors`}>{body}</Link>
        : <div className={shell}>{body}</div>}
    </li>
  )
}
