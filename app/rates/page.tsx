import type { Metadata } from 'next'
import Link from 'next/link'
import CtaBand from '@/components/CtaBand'
import { NIGHTLY } from '@/lib/rates'

export const metadata: Metadata = {
  title: 'Rates',
  description:
    'Camping, glamping, golf, Stay & Play packages, and seasonal pass rates for Wells Gray Golf & RV Resort. Open May–October.',
}

const campingRates = [
  { type: 'Creekside RV site (30-amp power, water, sani-dump)', rate: NIGHTLY['creekside-rv'] },
  { type: 'Full service RV site (30-amp power, water, sewer)', rate: NIGHTLY['full-service-rv'] },
  { type: 'Small RV site, under 25 ft (power, water)', rate: NIGHTLY['small-rv'] },
  { type: 'Field RV site (no hookups)', rate: NIGHTLY['rv-camping'] },
  { type: 'Horse corral and field RV site (2 people, 1 horse)', rate: NIGHTLY['horse-corrals'] },
  { type: 'Creekside tent site with power and water', rate: NIGHTLY['powered-tent'] },
  { type: 'Covered tent site', rate: NIGHTLY['covered-tent'] },
  { type: 'Regular tent site', rate: NIGHTLY.tent },
].map(r => ({ ...r, rate: `$${r.rate}/night` }))

const lodging = [
  { type: 'Glamping dome (2 adults)', rate: NIGHTLY['glamping-dome'] },
  { type: 'Fifth wheel camper (2 adults)', rate: NIGHTLY.trailer },
  { type: 'Sleeping cabin (2 people, 4 at most)', rate: NIGHTLY['sleeping-cabins'] },
].map(r => ({ ...r, rate: `$${r.rate}/night` }))

const extras = [
  { type: 'Extra person aged 12 or older, RV or tent', rate: '$5/night' },
  { type: 'Extra person aged 12 or older, cabin', rate: '$15/night' },
  { type: 'Dog or other pet (max 2 per site)', rate: '$5/night' },
  { type: 'Horse (max 20 corrals total)', rate: '$5/night' },
]

const golfRates = [
  { type: 'Golf · 9 holes', rate: '$30/person' },
  { type: 'Golf · 18 holes', rate: '$45/person' },
  { type: 'Disc Golf game', rate: '$10/person' },
]

const rentals = [
  { type: 'Golf cart · 9 holes (2 persons)', rate: '$25' },
  { type: 'Golf cart · 18 holes (2 persons)', rate: '$40' },
  { type: 'Pull cart (1 person)', rate: '$5' },
  { type: 'Golf clubs (set)', rate: '$10' },
  { type: 'Disc set', rate: '$10' },
]

const packages = [
  { type: '7 Days / 6 Nights · Stay & Play (2 persons)', rate: '$645' },
  { type: '6 Days / 5 Nights · Stay & Play (2 persons)', rate: '$595' },
  { type: '5 Days / 4 Nights · Stay & Play (2 persons)', rate: '$495' },
  { type: '4 Days / 3 Nights · Stay & Play (2 persons)', rate: '$405' },
  { type: '3 Days / 2 Nights · Stay & Play (2 persons)', rate: '$355' },
  { type: '2 Days / 1 Night · Stay & Play (2 persons)', rate: '$215' },
]

const passes = [
  { type: 'Golf Season Pass · Regular', rate: '$550' },
  { type: 'Golf Season Pass · Senior / Junior', rate: '$500' },
  { type: '10-Round Golf Pass', rate: '$250' },
  { type: '20-Round Golf Pass', rate: '$350' },
  { type: 'Gift certificate', rate: '$50 or $100' },
]

function RateTable({ rows }: { rows: { type: string; rate: string }[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-bark/10">
      <table className="w-full min-w-[320px]">
        <tbody>
          {rows.map((row, i) => (
            <tr key={row.type} className={i % 2 === 0 ? 'bg-white' : 'bg-parchment/50'}>
              <td className="px-5 py-3 font-body text-sm text-bark">{row.type}</td>
              <td className="px-5 py-3 font-body text-sm font-semibold text-rust text-right whitespace-nowrap">{row.rate}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function RatesPage() {
  return (
    <>

      {/* Header */}
      <section className="section-dark pt-32 pb-16">
        <div className="container-content">
          <h1 className="heading-display text-parchment">
            Rates and packages
          </h1>
          <p className="body-lead text-parchment/90 mt-4 max-w-prose">
            Prices for a site cover two guests aged 12 or older. Children under 12 stay free. Add 5% GST.
          </p>
        </div>
      </section>

      {/* Rates content */}
      <section className="section-light py-16 md:py-24">
        <div className="container-content grid lg:grid-cols-2 gap-x-12 gap-y-14 items-start">

          <div>
            <h2 className="font-display text-bark text-h3 mb-5">RV and tent sites</h2>
            <RateTable rows={campingRates} />
          </div>

          <div>
            <h2 className="font-display text-bark text-h3 mb-5">Dome, camper and cabins</h2>
            <RateTable rows={lodging} />
          </div>

          <div>
            <h2 className="font-display text-bark text-h3 mb-5">Extra people and animals</h2>
            <RateTable rows={extras} />
            <p className="font-body text-stone text-sm mt-3 leading-relaxed">
              Up to 4 persons over 12 per site (max 6 total). Max 2 dogs per site.
            </p>
          </div>

          <div>
            <h2 className="font-display text-bark text-h3 mb-5">Golf and disc golf</h2>
            <RateTable rows={golfRates} />
            <p className="font-body text-stone text-sm mt-3">
              Golf rates are per person and cannot be shared.
            </p>
          </div>

          <div>
            <h2 className="font-display text-bark text-h3 mb-5">Rentals</h2>
            <RateTable rows={rentals} />
          </div>

          <div>
            <h2 className="font-display text-bark text-h3 mb-3">Stay &amp; Play packages</h2>
            <p className="font-body text-stone text-sm mb-5 leading-relaxed">
              A serviced RV site and unlimited golf for two. A golf cart is not included.
            </p>
            <RateTable rows={packages} />
          </div>

          <div>
            <h2 className="font-display text-bark text-h3 mb-5">Passes and gift certificates</h2>
            <RateTable rows={passes} />
          </div>

          {/* Booking & Cancellation policy */}
          <div className="p-6 md:p-8 border border-ember/30 rounded-lg bg-white/50">
            <h2 className="font-display text-bark text-h4 mb-4">Deposit and cancellation</h2>
            <div className="space-y-3 font-body text-stone text-sm leading-relaxed">
              <p>50% of your booking amount is charged at time of reservation.</p>
              <p>The remaining balance is charged 30 days before arrival. Reservations made less than 30 days prior are charged in full.</p>
              <p>Refund, less the card fee, on cancellations made 30+ days before arrival. Cancellations less than 30 days before arrival are non-refundable.</p>
            </div>
          </div>

          {/* Seasonal village note */}
          <div className="p-6 md:p-8 bg-forest/5 border border-forest/20 rounded-lg">
            <h2 className="font-display text-bark text-h4 mb-3">Stay for the season</h2>
            <p className="font-body text-stone text-sm leading-relaxed mb-5">
              Interested in a full-season site? Our Seasonal Village pads run May–October and include golf, sauna, WIFI, and community amenities. Limited availability.
            </p>
            <Link href="/seasonal-village" className="btn-ember text-sm">See Seasonal Village</Link>
          </div>
        </div>
      </section>
      <CtaBand text="Ready to book?" />
    </>
  )
}
