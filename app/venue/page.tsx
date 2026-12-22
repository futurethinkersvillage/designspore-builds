import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import PageHero from '@/components/PageHero'

export const metadata: Metadata = {
  title: 'Weddings & Events',
  description:
    'A forest-edge gazebo that seats 120 people, overlooking a creek and a golf course. Weddings, reunions, retreats, and celebrations. Guests can stay on-site.',
}

const uses = [
  { label: 'Weddings & Vow Renewals', desc: 'The forest setting is the decoration. Ceremony and reception in one place, with your guests waking up here the next morning.' },
  { label: 'Family Reunions', desc: 'Everyone stays on-site. No hotels, no logistics. Three days together in the forest, the way a reunion should feel.' },
  { label: 'Wellness & Creative Retreats', desc: 'The sauna, the trails, the gazebo, the lake. Perfect for a group that wants to think, create, and reconnect.' },
  { label: 'Corporate Gatherings', desc: 'Take your team out of the boardroom and into the forest for a day or three.' },
  { label: 'Multi-Day Festivals', desc: 'There is space for tournaments and small festivals. Contact us early for large bookings.' },
  { label: 'Group Camping', desc: 'Booking for a group? RV sites, tent sites and cabins can all be reserved together.' },
]

export default function VenuePage() {
  return (
    <>

      <PageHero image="/images/461692343_10162000088875148_5722285476960156898_n.jpg" alt="A long table set for a wedding dinner in the gazebo" title="A wild, beautiful place to come together">
        <p>Weddings, reunions and retreats, with room for everyone to stay the night.</p>
      </PageHero>

      {/* Venue details */}
      <section className="section-light py-20 md:py-28">
        <div className="container-content">
          <div className="md:grid md:grid-cols-5 gap-12 md:gap-16 items-start">
            {/* Left: image */}
            <div className="md:col-span-3">
              <div className="relative h-[360px] md:h-[500px] rounded-lg overflow-hidden mb-5">
                <Image
                  src="/images/wellsgraygolf12.jpg"
                  alt="Inside the timber gazebo, with picnic tables and a stone fireplace"
                  fill
                  className="object-cover"
                  sizes="(max-width: 768px) 100vw, 60vw"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="relative h-[180px] rounded-lg overflow-hidden">
                  <Image
                    src="/images/461719795_10162000089565148_4909250211936855684_n.jpg"
                    alt="A bride and four bridesmaids running across the golf course"
                    fill
                    className="object-cover"
                    sizes="30vw"
                  />
                </div>
                <div className="relative h-[180px] rounded-lg overflow-hidden">
                  <Image
                    src="/images/457303431_10161883687870148_8848637454076928890_n.jpg"
                    alt="A couple in wedding clothes beside the creek"
                    fill
                    className="object-cover"
                    sizes="30vw"
                  />
                </div>
              </div>
            </div>

            {/* Right: details */}
            <div className="md:col-span-2 mt-10 md:mt-0">
              <h2 className="heading-h2 text-bark mb-5">The timber gazebo</h2>
              <p className="font-body text-stone text-base leading-relaxed mb-6">
                Our open-air gazebo overlooks the golf course and creek. It seats up to 120 people and includes basic kitchen facilities, tables, and nearby washrooms. The surrounding land gives you plenty of space for photos, gathering, and breathing room.
              </p>
              <ul className="space-y-3 mb-8">
                {[
                  'Seats up to 120 guests',
                  'Basic kitchen facilities',
                  'Tables and chairs available',
                  'Golf course & creek views',
                  'On-site washrooms',
                  'Parking for all guests',
                ].map(d => (
                  <li key={d} className="font-body text-sm text-stone flex gap-2">
                    {d}
                  </li>
                ))}
              </ul>
              <div className="p-5 bg-bark/5 rounded-lg border border-bark/10 mb-7">
                <p className="font-display text-bark text-lg mb-2">Your guests sleep here too</p>
                <p className="font-body text-stone text-sm leading-relaxed">
                  RV sites, tenting, cabins, and the glamping dome are available for your guests. No shuttle buses. No tight timelines. Just show up, celebrate, and go to sleep under the trees.
                </p>
              </div>
              <Link href="/contact" className="btn-ember">
                Ask about your date
              </Link>
              <p className="font-body text-xs text-stone mt-4">
                Summer weekends book early. Reach out as soon as you have a date in mind.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Uses */}
      <section className="section-dark py-20 md:py-24">
        <div className="container-content">
          <div className="mb-12">
            <h2 className="heading-h2 text-parchment">What people host here</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-x-12 gap-y-10">
            {uses.map((u, i) => (
              <div key={u.label}>
                <h3 className="font-display text-parchment text-lg mb-2">{u.label}</h3>
                <p className="font-body text-parchment/85 text-sm leading-relaxed">{u.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Wedding photo credit */}
      <section className="section-light py-14">
        <div className="container-content">
          <div className="md:flex items-center justify-between gap-10">
            <div>
              <h2 className="heading-h2 text-bark mb-4">Tell us your date</h2>
              <p className="body-lead text-stone max-w-prose">
                Tell us what you're planning and when. We'll let you know what's available and how we can make it work.
              </p>
            </div>
            <Link href="/contact" className="btn-ember mt-8 md:mt-0 shrink-0">
              Contact us
            </Link>
          </div>
          <p className="font-body text-xs text-stone mt-8 border-t border-bark/10 pt-6">
            Wedding photography on this page by{' '}
            <a href="http://www.earthinbloom.ca/" target="_blank" rel="noopener noreferrer" className="underline hover:text-ember transition-colors">
              Camille Dhillon at Earth in Bloom Photography
            </a>
          </p>
        </div>
      </section>
    </>
  )
}
