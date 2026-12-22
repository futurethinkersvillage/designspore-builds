import type { Metadata } from 'next'
import Image from 'next/image'
import CtaBand from '@/components/CtaBand'
import PageHero from '@/components/PageHero'

export const metadata: Metadata = {
  title: 'Play',
  description: 'Nine holes of golf, 18 holes of disc golf, a wood-fired sauna and a private swimming lake at Wells Gray Golf & RV Resort.',
}

const activities = [
  { name: '9-hole golf course', price: '$30 for 9 holes, $45 for 18', img: '/images/golf-light.jpg', alt: 'Low sun across a fairway lined with tall spruce', desc: "A relaxed forest course with mountains on every side. Take your time, lose a ball in the trees, and don't mind at all. Play it twice for 18.", facts: ['Golf cart $25 for 9 holes', 'Clubs $10', 'Season passes and Stay & Play packages'] },
  { name: 'Wood-fired sauna', price: '$50 for a private session', img: '/images/PXL_20250629_025242307-EDIT-scaled.jpg', alt: 'The barrel sauna beside the creek in evening light', desc: 'A barrel sauna on the bank of the creek. Heat up, then step straight into cold running water.', facts: ['Up to 8 people', 'Reserve it with your stay'] },
  { name: 'Private swimming lake', price: 'Comes with your stay', img: '/images/lake.jpg', alt: "Clouds reflected in the resort's swimming lake", desc: 'A quiet lake for guests of the resort. Swim, float, and watch the dragonflies.', facts: ['Picnic tables on the shore'] },
  { name: '18-hole disc golf', price: '$10 a game', img: '/images/disc-golf.jpg', alt: 'A player about to throw a disc against the evening sky', desc: 'Eighteen baskets through forest and open meadow. Good for a first game or a serious one.', facts: ['Disc set $10'] },
  { name: 'Camp store and gathering places', price: 'Open to everyone', img: '/images/PXL_20240701_001257503-scaled.jpg', alt: 'Guests at picnic tables in front of the log-cabin camp store', desc: 'Get ice cream, find a table, and meet the people camped beside you.', facts: ['Kids play areas', 'Fire pits'] },
]

export default function PlayPage() {
  return (
    <>
      <PageHero image="/images/wellsgraygolf8.jpg" alt="The golf course, the lake and the creek from the air" title="Stay all day without starting the car">
        <p>Golf, disc golf, the sauna and the lake are all on the property.</p>
      </PageHero>
      <section className="section-light py-20 md:py-28">
        <div className="container-content space-y-16 md:space-y-24">
          {activities.map((a, i) => (
            <article key={a.name} className="grid md:grid-cols-12 gap-6 md:gap-12 items-center">
              <div className={`relative h-[280px] md:h-[420px] rounded-lg overflow-hidden md:col-span-7 ${i % 2 ? 'md:order-2' : ''}`}>
                <Image src={a.img} alt={a.alt} fill sizes="(max-width: 768px) 100vw, 58vw" className="object-cover" />
              </div>
              <div className="md:col-span-5">
                <h2 className="heading-h3">{a.name}</h2>
                <p className="font-body font-semibold text-rust mt-2">{a.price}</p>
                <p className="body-text text-stone mt-4">{a.desc}</p>
                <p className="font-body text-sm text-stone mt-3">{a.facts.join(' · ')}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
      <CtaBand text="Add golf or a sauna when you book your stay." />
    </>
  )
}
