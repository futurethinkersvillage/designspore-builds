import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import PageHero from '@/components/PageHero'
import SearchBar from '@/components/booking/SearchBar'
import { CATEGORIES } from '@/lib/booking/catalog'
import { NIGHTLY } from '@/lib/rates'

export const metadata: Metadata = {
  title: 'Stay',
  description: 'Creekside RV sites, a glamping dome, sleeping cabins, tent sites and horse corrals at Wells Gray Golf & RV Resort in Clearwater, BC.',
}

const price = (slug: string) => (slug === 'tenting' ? `From $${NIGHTLY.tent} a night` : `$${NIGHTLY[slug as keyof typeof NIGHTLY]} a night`)
const order = ['creekside-rv', 'glamping-dome', 'full-service-rv', 'sleeping-cabins', 'tenting', 'trailer', 'small-rv', 'rv-camping', 'horse-corrals']
const lead = order.slice(0, 4).map(s => CATEGORIES.find(c => c.slug === s)!)
const rest = order.slice(4).map(s => CATEGORIES.find(c => c.slug === s)!)

const included = ['Private swimming lake', 'Hot showers and washrooms', 'Fire pits and picnic tables', 'Kids play areas', 'Forest and creek paths', 'Sani-dump for RVs']
const extra = ['Golf and disc golf', 'Wood-fired sauna', 'Laundry', 'Firewood and ice', 'Golf cart and club rental', 'Horse corrals']

export default function StayPage() {
  return (
    <>
      <PageHero image="/images/20210924_172621-scaled.jpg" alt="A motorhome under yellow autumn trees" title="Find your spot in the forest" position="60% 60%">
        <p>Bring an RV, pitch a tent, or sleep in one of ours.</p>
      </PageHero>

      <section className="bg-bark pb-14 md:pb-16">
        <div className="container-content"><SearchBar /></div>
      </section>

      <section className="section-light py-20 md:py-28">
        <div className="container-content space-y-16 md:space-y-24">
          {lead.map((c, i) => (
            <article key={c.slug} className="grid md:grid-cols-12 gap-6 md:gap-12 items-center">
              <div className={`relative h-[280px] md:h-[430px] rounded-lg overflow-hidden md:col-span-7 ${i % 2 ? 'md:order-2' : ''}`}>
                <Image src={c.slug === 'glamping-dome' ? '/images/stay-dome-interior.jpg' : c.photo} alt={c.slug === 'glamping-dome' ? 'Inside the dome: a queen bed, a table for two and a clear wall facing the grass' : c.photoAlt}
                  fill sizes="(max-width: 768px) 100vw, 58vw" className="object-cover" />
              </div>
              <div className="md:col-span-5">
                <h2 className="heading-h3">{c.name}</h2>
                <p className="font-body font-semibold text-rust mt-2">{price(c.slug)}</p>
                <p className="body-text text-stone mt-4">{c.blurb}</p>
                <p className="font-body text-sm text-stone mt-3">{c.facts.join(' · ')}</p>
                <Link href={`/book/${c.slug}`} className="btn-ember mt-6">Check dates</Link>
              </div>
            </article>
          ))}

          <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-10 border-t border-bark/15 pt-14">
            {rest.map(c => (
              <li key={c.slug}>
                <Link href={`/book/${c.slug}`} className="group block">
                  <div className="relative h-[230px] rounded-lg overflow-hidden">
                    <Image src={c.photo} alt={c.photoAlt} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                  </div>
                  <h2 className="font-display text-xl mt-4 group-hover:underline underline-offset-4">{c.name}</h2>
                  <p className="font-body text-sm font-semibold text-rust mt-1">{price(c.slug)}</p>
                  <p className="font-body text-stone mt-2">{c.blurb}</p>
                </Link>
              </li>
            ))}
            <li>
              <Link href="/seasonal-village" className="group flex flex-col justify-end h-full min-h-[230px] rounded-lg bg-forest text-parchment p-6">
                <h2 className="font-display text-xl group-hover:underline underline-offset-4">Stay for the whole season</h2>
                <p className="font-body text-parchment/90 mt-2">Join the waitlist for your own site from May to October.</p>
              </Link>
            </li>
          </ul>
        </div>
      </section>

      <section className="section-dark py-16 md:py-24">
        <div className="container-content grid md:grid-cols-2 gap-12 md:gap-20">
          <Items title="Comes with your stay" items={included} />
          <Items title="Costs a little extra" items={extra} />
          <p className="md:col-span-2 font-body text-parchment/85 max-w-prose">
            The serviced RV sites have WIFI. The field and the tent sites do not.{' '}
            <Link href="/rates" className="underline underline-offset-4">See all rates</Link>
          </p>
        </div>
      </section>
    </>
  )
}

function Items({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h2 className="heading-h3 mb-5">{title}</h2>
      <ul className="divide-y divide-parchment/15 border-y border-parchment/15 font-body">
        {items.map(i => <li key={i} className="py-3">{i}</li>)}
      </ul>
    </div>
  )
}
