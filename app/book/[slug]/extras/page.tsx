import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { BOOKABLE_EXTRAS, OFFICE_EXTRAS, animalLimits } from '@/lib/booking/catalog'
import { loadChoice } from '@/lib/booking/load'
import { tripQuery, type Query } from '@/lib/booking/trip'
import ExtrasPicker from '@/components/booking/ExtrasPicker'
import Problem from '@/components/booking/Problem'
import Steps from '@/components/booking/Steps'
import TripBar from '@/components/booking/TripBar'

export const metadata: Metadata = { title: 'Add to Your Stay', robots: { index: false } }

export default async function ExtrasPage({ params, searchParams }: { params: { slug: string }; searchParams: Query }) {
  const c = await loadChoice(params.slug, searchParams)
  if (!c) notFound()
  const back = `/book/${c.cat.slug}?${tripQuery(c.trip, { site: c.site })}`
  return (
    <>
      <TripBar key={tripQuery(c.trip)} trip={c.trip} action={`/book/${c.cat.slug}`} />
      <div className="container-content py-8 md:py-12">
        <Steps now="Extras" />
        {c.problem ? <Problem kind={c.problem} back={back} opens={'opens' in c ? c.opens : undefined} /> : (
          <>
            <h1 className="heading-h2">{animalLimits(c.cat.slug).pets ? 'Add golf, a sauna or your dog' : 'Add golf or a sauna'}</h1>
            <p className="body-lead text-parchment/85 mt-3 mb-10 max-w-prose">Reserve them now with your stay, or skip this step.</p>
            <ExtrasPicker
              slug={c.cat.slug} trip={c.trip} item={c.option.item} site={c.site} nightly={c.nightly}
              stayName={c.site ? `${c.option.name}, site ${c.site}` : c.option.name}
              animals={c.animals} limits={animalLimits(c.cat.slug)}
              picked={Object.fromEntries(c.extras.map(e => [e.item, e.qty]))}
              groups={BOOKABLE_EXTRAS.map(g => ({ group: g.group, items: g.items.map(e => {
                const l = c.live.item(e.item)
                return { ...e, price: l?.each ?? 0, open: l?.status === 'open', max: Math.min(12, l?.left ?? 12) }
              }) }))}
              office={OFFICE_EXTRAS.flatMap(e => { const l = c.live.item(e.item); return l ? [{ name: e.name, price: l.each }] : [] })}
            />
          </>
        )}
        <p className="mt-10"><Link href={back} className="font-body text-sm underline underline-offset-4 text-parchment/80 hover:text-parchment">Back to {c.cat.name}</Link></p>
      </div>
    </>
  )
}
