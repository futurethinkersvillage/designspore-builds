import type { Metadata } from 'next'
import Image from 'next/image'
import CtaBand from '@/components/CtaBand'
import PageHero from '@/components/PageHero'

export const metadata: Metadata = {
  title: 'Explore',
  description: 'Dawson Falls, Helmcken Falls, Moul Falls and Spahats Creek are all within 30 minutes of Wells Gray Golf & RV Resort.',
}

const falls = [
  { name: 'Dawson Falls', drive: '8 min', desc: 'The Murtle River drops over a wide ledge of lava. A short, easy walk from the road.' },
  { name: 'Moul Falls', drive: '15 min', desc: 'A walk of about 6 km, there and back. At low water you can go down to the pool and stand behind the falls.' },
  { name: 'Helmcken Falls', drive: '20 min', desc: 'One of the highest waterfalls in Canada: 141 metres, straight down. The viewpoint is a few steps from the parking area.' },
  { name: 'Spahats Falls', drive: '30 min', desc: 'The creek pours out of a slot in the canyon wall. The viewpoint is a short walk from the parking area.' },
]

const adventures = [
  { name: 'Whitewater rafting', desc: 'Half-day and full-day trips on the Clearwater River with local outfitters.' },
  { name: 'Horseback riding', desc: 'Trail rides through forest and meadow with local guides.' },
  { name: 'Canoes and kayaks', desc: 'Clearwater Lake is 45 minutes up the road, with rentals and boat tours.' },
  { name: 'Wildlife', desc: 'Moose, black bears and osprey. The park road is best at dawn.' },
]

export default function ExplorePage() {
  return (
    <>
      <PageHero image="/images/aerial.jpg" alt="Clearwater Valley Road, the resort and forest to the horizon, from the air" title="Adventure starts right outside your door">
        <p>The resort is surrounded by Wells Gray Park. The road to the falls goes past our gate.</p>
      </PageHero>

      <section className="section-light py-20 md:py-28">
        <div className="container-content">
          <h2 className="heading-h2">Four waterfalls, all within 30 minutes</h2>
          <p className="body-lead text-stone mt-4 mb-10 max-w-prose">Drive times are from our gate, in summer.</p>
          <ul className="border-t border-bark/20">
            {falls.map(f => (
              <li key={f.name} className="grid grid-cols-[1fr_auto] md:grid-cols-[1fr_2fr_auto] gap-x-8 gap-y-2 items-baseline py-6 border-b border-bark/20">
                <h3 className="font-display text-2xl">{f.name}</h3>
                <p className="font-body text-stone col-span-2 md:col-span-1 order-3 md:order-none max-w-prose">{f.desc}</p>
                <p className="font-display text-2xl text-rust text-right">{f.drive}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section-dark py-20 md:py-24">
        <div className="container-content grid md:grid-cols-2 gap-10 md:gap-16 items-center">
          <div>
            <h2 className="heading-h2">5,250 square kilometres of wild</h2>
            <p className="body-lead text-parchment/90 mt-5">
              Wells Gray is one of the largest parks in British Columbia. It has volcanoes, old-growth forest, long lakes, and so many falls that people call it Canada's waterfall park.
            </p>
          </div>
          <div className="relative h-[300px] md:h-[420px] rounded-lg overflow-hidden">
            <Image src="/images/moose.jpg" alt="A moose standing beside the lake" fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover" />
          </div>
        </div>
      </section>

      <section className="section-light py-20 md:py-24">
        <div className="container-content">
          <h2 className="heading-h2 mb-10">Go further with a guide</h2>
          <dl className="grid sm:grid-cols-2 gap-x-16 gap-y-9">
            {adventures.map(a => (
              <div key={a.name}>
                <dt className="font-display text-xl">{a.name}</dt>
                <dd className="font-body text-stone mt-2 max-w-prose">{a.desc}</dd>
              </div>
            ))}
          </dl>
          <p className="font-body text-stone mt-10">Ask at the office. We know the local guides, and which trails are good this week.</p>
        </div>
      </section>

      <section className="relative bg-bark min-h-[70dvh] flex items-end overflow-hidden">
        <Image src="/images/creek-autumn.jpg" alt="Yellow autumn trees reflected in the creek" fill sizes="100vw" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-bark via-bark/40 to-transparent" />
        <div className="container-content relative py-16">
          <h2 className="heading-h2 max-w-2xl">Or do nothing at all</h2>
          <p className="body-lead text-parchment max-w-[560px] mt-4">Skip stones in the creek with your kids. Sit around the fire until everyone is too tired to talk.</p>
        </div>
      </section>
      <CtaBand text="Make this your basecamp." />
    </>
  )
}
