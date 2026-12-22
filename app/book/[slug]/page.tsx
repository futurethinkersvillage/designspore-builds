import { promises as fs } from 'fs'
import path from 'path'
import Image from 'next/image'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { findCategory } from '@/lib/booking/catalog'
import { getLive } from '@/lib/booking/checkfront'
import { siteLength } from '@/lib/booking/fit'
import { firstBookableNight, longDate, resortToday } from '@/lib/booking/season'
import { readInt, readTrip, tripQuery, type Query } from '@/lib/booking/trip'
import type { SiteMapData, SiteRow } from '@/lib/booking/types'
import Notice, { CantCheck } from '@/components/booking/Notice'
import StayPicker from '@/components/booking/StayPicker'
import Steps from '@/components/booking/Steps'
import TripBar from '@/components/booking/TripBar'

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const cat = findCategory(params.slug)
  return cat ? { title: `Book ${cat.name}`, description: cat.blurb } : {}
}

async function siteMap(): Promise<SiteMapData> {
  return JSON.parse(await fs.readFile(path.join(process.cwd(), 'public/booking/map/sites.json'), 'utf8'))
}

export default async function StayPage({ params, searchParams }: { params: { slug: string }; searchParams: Query }) {
  const cat = findCategory(params.slug)
  if (!cat) notFound()
  const trip = readTrip(searchParams)
  const [live, map] = await Promise.all([
    trip.from && trip.to ? getLive(trip.from, trip.to) : null,
    cat.sites.length ? siteMap() : null,
  ])

  const sites: SiteRow[] = cat.sites.map(n => {
    const m = map?.sites.find(s => s.site_number === n)
    const l = live?.site(n)
    return {
      number: n, maxLengthFt: siteLength(n, m?.max_rv_length_ft ?? null), widthFt: m?.width_ft ?? null,
      free: l?.status === 'open', nightly: l?.nightly ?? null,
    }
  })
  const options = cat.options.map(o => ({ ...o, live: live?.item(o.item) ?? null }))
  const open = options.some(o => o.live?.status === 'open') && (!sites.length || sites.some(s => s.free))
  const closed = options.every(o => o.live?.status === 'closed')
  const tooMany = trip.guests > cat.maxGuests

  return (
    <>
      <TripBar key={tripQuery(trip)} trip={trip} action={`/book/${cat.slug}`} />
      <div className="container-content py-8 md:py-12">
        <Steps now="Site" />
        <div className="grid md:grid-cols-[1.1fr_1fr] gap-6 md:gap-12 items-center mb-10">
          <div>
            <h1 className="heading-h2 text-balance">{cat.name}</h1>
            <p className="body-lead text-parchment/85 mt-3 max-w-prose">{cat.blurb}</p>
            <p className="font-body text-parchment/75 text-sm mt-4">{cat.facts.join(' · ')}</p>
          </div>
          <div className="relative aspect-[3/2] md:aspect-[16/9] rounded-lg overflow-hidden">
            <Image src={cat.photo} alt={cat.photoAlt} fill priority sizes="(max-width: 768px) 100vw, 45vw" className="object-cover" />
          </div>
        </div>

        {!trip.from ? (
          <Notice title="Choose your dates">Set your arrival and departure above. Then we will show you what is free.</Notice>
        ) : !live ? <CantCheck /> : tooMany ? (
          <Notice title={`This stay is for up to ${cat.maxGuests} guests`}>Change the number of guests above, or choose a different stay.</Notice>
        ) : !open ? (
          <Notice title={closed ? 'We are closed on those dates' : 'Booked on those dates'}>
            {closed ? `The next night you can book is ${longDate(firstBookableNight(resortToday()))}.` : 'Change your dates above, or choose a different stay.'}
          </Notice>
        ) : (
          <StayPicker slug={cat.slug} kind={cat.kind} trip={trip} options={options} sites={sites} map={map}
            initialSite={readInt(searchParams.site)} />
        )}
      </div>
    </>
  )
}
