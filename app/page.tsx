import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import HeroVideo from '@/components/HeroVideo'
import SearchBar from '@/components/booking/SearchBar'
import { NIGHTLY } from '@/lib/rates'

export const metadata: Metadata = {
  title: { absolute: 'Wells Gray Golf & RV Resort, Clearwater, BC' },
  description:
    'Creekside RV sites, a glamping dome, cabins, 9-hole golf, a wood-fired sauna and a private lake, surrounded by Wells Gray Park in Clearwater, BC, Canada.',
}

const stays = [
  { href: '/book/glamping-dome', name: 'Glamping dome', price: NIGHTLY['glamping-dome'], img: '/images/stay-dome-dusk.jpg', alt: 'The glamping dome on its deck under a pink evening sky', desc: 'A queen bed, a clear wall that faces the trees, and your own fire pit.' },
  { href: '/book/creekside-rv', name: 'Creekside RV sites', price: NIGHTLY['creekside-rv'], img: '/images/20210731_180321-scaled.jpg', alt: 'A fifth wheel parked beside the creek', desc: 'Power, water and a fire pit on the bank of the creek.' },
  { href: '/book/sleeping-cabins', name: 'Sleeping cabins', price: NIGHTLY['sleeping-cabins'], img: '/images/cabin-table-umbrella.jpg', alt: 'A red sleeping cabin with a picnic table, an umbrella and two chairs', desc: 'Small wooden cabins with power. Bring your bedding.' },
]

export default function Home() {
  return (
    <>
      <section className="relative min-h-[100dvh] flex items-end bg-bark overflow-hidden">
        <HeroVideo />
        <div className="absolute inset-0 bg-gradient-to-t from-bark via-bark/40 to-bark/10" />
        <div className="container-content relative pb-12 md:pb-16 pt-32">
          <h1 className="font-display font-light text-parchment text-[2.75rem] leading-[1.05] sm:text-6xl lg:text-display-lg tracking-tight max-w-4xl">
            Where the forest becomes home
          </h1>
          <p className="body-lead text-parchment max-w-[560px] mt-5 mb-8">
            Creekside camping, golf, a wood-fired sauna and a private lake, surrounded by Wells Gray Park.
          </p>
          <SearchBar />
        </div>
      </section>

      <section className="section-light py-20 md:py-28">
        <div className="container-content">
          <div className="md:flex items-end justify-between gap-10 mb-10 md:mb-12">
            <h2 className="heading-h2">Find your spot in the forest</h2>
            <Link href="/stay" className="btn-outline-dark mt-5 md:mt-0 shrink-0">See all nine ways to stay</Link>
          </div>
          <div className="grid gap-8 md:gap-6 md:grid-cols-12">
            {stays.map((s, i) => (
              <Link key={s.href} href={s.href} className={`group block ${i === 0 ? 'md:col-span-6' : 'md:col-span-3'}`}>
                <div className="relative h-[300px] md:h-[440px] rounded-lg overflow-hidden">
                  <Image src={s.img} alt={s.alt} fill sizes={i === 0 ? '(max-width: 768px) 100vw, 50vw' : '(max-width: 768px) 100vw, 40vw'}
                    className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                </div>
                <div className="flex items-baseline justify-between gap-3 mt-4">
                  <h3 className="font-display text-xl group-hover:underline underline-offset-4">{s.name}</h3>
                  <p className="font-body text-sm font-semibold text-rust shrink-0">${s.price} a night</p>
                </div>
                <p className="font-body text-stone text-base mt-1">{s.desc}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section-dark py-20 md:py-28">
        <div className="container-content">
          <h2 className="heading-h2 max-w-2xl mb-10 md:mb-14">Golf in the morning, the creek in the afternoon, the sauna at night</h2>
          <div className="grid md:grid-cols-2 gap-x-6 gap-y-10">
            <Activity img="/images/PXL_20250629_025242307-EDIT-scaled.jpg" alt="The barrel sauna beside the creek in evening light" name="Wood-fired sauna"
              text="Book a private session by the creek. Heat up, then step into cold water." className="md:row-span-2" tall />
            <Activity img="/images/golf-light.jpg" alt="Low sun across a fairway lined with tall spruce" name="Nine holes of golf"
              text="An easy forest course with mountain views. Carts and clubs are here to rent." />
            <Activity img="/images/lake.jpg" alt="Clouds reflected in the resort's swimming lake" name="Private lake"
              text="Swim, float, or sit on the grass. It comes with your stay." />
          </div>
          <Link href="/play" className="btn-outline-parchment mt-12">See everything to do</Link>
        </div>
      </section>

      <section className="relative bg-bark min-h-[80dvh] flex items-end overflow-hidden">
        <Image src="/images/creek.jpg" alt="The creek running over boulders between green trees" fill sizes="100vw" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-bark via-bark/50 to-transparent" />
        <div className="container-content relative py-16 md:py-20">
          <h2 className="heading-h2 max-w-2xl">Dawson Falls is 8 minutes from your campsite</h2>
          <p className="body-lead text-parchment max-w-[560px] mt-4 mb-8">
            Helmcken Falls, 141 metres high, is 20 minutes away. The road to the park goes past our gate.
          </p>
          <Link href="/explore" className="btn-ember">Plan your days</Link>
        </div>
      </section>

      <section className="section-light py-20 md:py-28">
        <div className="container-content grid md:grid-cols-2 gap-10 md:gap-16 items-center">
          <div className="grid grid-cols-5 gap-3">
            <div className="relative col-span-3 h-[300px] md:h-[440px] rounded-lg overflow-hidden">
              <Image src="/images/461719795_10162000089565148_4909250211936855684_n.jpg" alt="A bride and four bridesmaids running across the golf course" fill sizes="(max-width: 768px) 60vw, 30vw" className="object-cover" />
            </div>
            <div className="relative col-span-2 h-[300px] md:h-[440px] rounded-lg overflow-hidden">
              <Image src="/images/457303431_10161883687870148_8848637454076928890_n.jpg" alt="A couple in wedding clothes beside the creek" fill sizes="(max-width: 768px) 40vw, 20vw" className="object-cover" />
            </div>
          </div>
          <div>
            <h2 className="heading-h2">Get married here, and stay the weekend</h2>
            <p className="body-lead text-stone mt-5 mb-7">
              The timber gazebo seats 120 and looks over the golf course. Your guests can camp, or take a cabin or the dome, so nobody has to drive home.
            </p>
            <Link href="/venue" className="btn-ember">Plan your event</Link>
          </div>
        </div>
      </section>

      <section className="section-forest py-20 md:py-24">
        <div className="container-content grid md:grid-cols-2 gap-10 md:gap-16 items-center">
          <div>
            <h2 className="heading-h2">Come back every summer</h2>
            <p className="body-lead text-parchment mt-5 mb-7">
              The Seasonal Village is for remote workers, families and free spirits who want their own site from May to October, and neighbours they know.
            </p>
            <Link href="/seasonal-village" className="btn-outline-parchment">About the Seasonal Village</Link>
          </div>
          <div className="relative h-[300px] md:h-[400px] rounded-lg overflow-hidden">
            <Image src="/images/PXL_20230924_013649576-scaled.jpg" alt="People around the fire inside the gazebo at dusk" fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover" />
          </div>
        </div>
      </section>

      <section className="section-light py-20 md:py-28">
        <div className="container-content">
          <figure className="max-w-4xl">
            <blockquote className="font-display font-light text-2xl md:text-4xl leading-snug">
              “Wonderful spot to bring the family! Awesome campsites, clean bathrooms and showers, awesome little lake. We will definitely be back.”
            </blockquote>
            <figcaption className="font-body text-stone mt-5">Kaycee Michelle</figcaption>
          </figure>
          <div className="grid md:grid-cols-2 gap-10 md:gap-16 mt-14 pt-10 border-t border-bark/15">
            <Quote name="Carrie Neal">A little slice of paradise tucked into the mountains. The resort is well maintained and the amenities are great!</Quote>
            <Quote name="Rob Tellier">What a Picture Perfect place to camp and/or golf at the same time! The setting is absolutely beautiful.</Quote>
          </div>
        </div>
      </section>

      <section className="section-dark py-20 md:py-24">
        <div className="container-content md:flex items-center justify-between gap-10">
          <div>
            <h2 className="heading-h2">Long weekends fill first</h2>
            <p className="body-lead text-parchment/85 mt-3">Book with us directly. Cancel 30 days before you arrive for a refund, less the card fee.</p>
          </div>
          <Link href="/book" className="btn-ember mt-7 md:mt-0 shrink-0">Check your dates</Link>
        </div>
      </section>
    </>
  )
}

function Activity({ img, alt, name, text, className = '', tall }: { img: string; alt: string; name: string; text: string; className?: string; tall?: boolean }) {
  return (
    <div className={`flex flex-col ${className}`}>
      <div className={`relative rounded-lg overflow-hidden h-[260px] ${tall ? 'md:h-auto md:flex-1' : 'md:h-[270px]'}`}>
        <Image src={img} alt={alt} fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover" />
      </div>
      <h3 className="font-display text-xl mt-4">{name}</h3>
      <p className="font-body text-parchment/85 mt-1 max-w-prose">{text}</p>
    </div>
  )
}

function Quote({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <figure>
      <blockquote className="font-body text-lg leading-relaxed">“{children}”</blockquote>
      <figcaption className="font-body text-stone text-sm mt-3">{name}</figcaption>
    </figure>
  )
}
