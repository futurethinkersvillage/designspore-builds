import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import InquiryForm from '@/components/InquiryForm'
import PageHero from '@/components/PageHero'

export const metadata: Metadata = {
  title: 'Seasonal Village',
  description:
    'Join the Wells Gray Seasonal Village. A limited number of seasonal RV sites for remote workers, families, and free spirits who want to return each summer and build something together.',
}

const pillars = [
  {
    label: 'Remote Work & Entrepreneurship',
    desc: 'WIFI at your site and a community of people who build things. Work from the woods.',
  },
  {
    label: 'Family and Belonging',
    desc: 'Return each year to the same community. Your kids know the neighbours. You know the trails. This place becomes yours.',
  },
  {
    label: 'Living Well',
    desc: 'Sauna. Cold creek. Forest walks. Golf and disc golf. A rhythm of life that a city schedule can\'t replicate.',
  },
  {
    label: 'Building with Purpose',
    desc: 'Be part of something early. Help shape what Wells Gray Village becomes, with your ideas and your presence.',
  },
]

const included = [
  '30-amp site (50-amp upgrade coming)',
  'Fast WIFI at every site',
  'Laundry facilities',
  'Sauna access (weekly sessions)',
  'Golf & disc golf memberships (×2)',
  'Community events',
  'Bonus: 1 night in glamping dome',
]

const comingSoon = [
  'Co-working space and café in the gazebo',
  'A bigger maker space with shared tools',
  'Community garden & shared kitchen',
  'Hot tub & outdoor gym',
  'Mini cabins & park model RVs',
  'Seasonal retreats & events',
  'Software that helps run the village',
]

const faqs = [
  {
    q: 'What is the season?',
    a: 'May 1 – October 10. Seasonal pads are available for the full season or extended periods within it.',
  },
  {
    q: 'What can I bring?',
    a: 'RVs, camper vans, tiny homes, and park models. Express interest in future dome or cabin options on the waitlist form.',
  },
  {
    q: 'Can I bring my family and pets?',
    a: 'Absolutely. The village is family-friendly and pet-friendly. Many families join us for the full season.',
  },
  {
    q: 'What\'s the vibe?',
    a: 'Self-directed, creative, and community-oriented. This is not a typical campground. It\'s a culture you help build.',
  },
  {
    q: 'How far is it?',
    a: '6624 Clearwater Valley Rd, Clearwater, BC. It is 40 minutes up the valley from Highway 5, surrounded by Wells Gray Park.',
  },
]

export default function SeasonalVillagePage() {
  return (
    <>

      <PageHero image="/images/PXL_20230924_013649576-scaled.jpg" alt="People around the fire inside the gazebo at dusk" title="Not just a campground. A culture.">
        <p>Your own RV site from May to October, kids who know the neighbours, and people who build things together.</p>
        <Link href="#waitlist" className="btn-ember mt-7">Join the waitlist</Link>
      </PageHero>

      {/* What's missing */}
      <section className="section-dark py-20 md:py-24">
        <div className="container-content">
          <div className="md:grid md:grid-cols-2 gap-14 md:gap-20 items-center">
            <div>
              <h2 className="heading-h2 text-parchment mb-5">
                A summer home base
              </h2>
              <p className="body-lead text-parchment/85 mb-5">
                Most campgrounds give you a spot to park. We're building something different: a recurring community of people who show up each summer, build relationships over years, and feel genuinely at home.
              </p>
              <p className="font-body text-parchment/85 text-base leading-relaxed">
                Inspired by dacha culture and seasonal cottage living, for remote workers, creative families, and people who want to live with intention.
              </p>
            </div>
            <div className="relative h-[340px] md:h-[420px] rounded-lg overflow-hidden mt-8 md:mt-0">
              <Image
                src="/images/stay-small-rv.jpg"
                alt="RVs parked among tall spruce trees"
                fill
                className="object-cover"
                sizes="(max-width: 768px) 100vw, 50vw"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 4 pillars */}
      <section className="section-light py-20 md:py-28">
        <div className="container-content">
          <div className="mb-12">
            <h2 className="heading-h2 text-bark">Four things we build around</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-16 gap-y-10">
            {pillars.map((p, i) => (
              <div key={p.label}>
                <h3 className="font-display text-bark text-h4 mb-3">{p.label}</h3>
                <p className="font-body text-stone text-base leading-relaxed">{p.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* What's included */}
      <section className="section-dark py-20 md:py-24">
        <div className="container-content">
          <div className="md:grid md:grid-cols-2 gap-14 items-start">
            <div>
              <h2 className="heading-h2 text-parchment mb-8">Your site includes</h2>
              <ul className="space-y-3">
                {included.map(item => (
                  <li key={item} className="font-body text-parchment/85 text-base flex gap-3">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="mt-10 md:mt-0">
              <h2 className="heading-h2 text-parchment mb-8">Planned, not here yet</h2>
              <ul className="space-y-3">
                {comingSoon.map(item => (
                  <li key={item} className="font-body text-parchment/85 text-base flex gap-3">
                    {item}
                  </li>
                ))}
              </ul>
              <p className="font-body text-parchment/85 text-sm mt-6">
                Join early. Help shape what's next.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Waitlist form */}
      <section id="waitlist" className="section-light py-20 md:py-28">
        <div className="container-content">
          <div className="max-w-2xl mx-auto">
            <div className="mb-10">
              <h2 className="heading-h2 text-bark mb-4">Join the waitlist</h2>
              <p className="body-lead text-stone">
                We'll reach out when sites become available. Early joiners help shape the community.
              </p>
            </div>

            <InquiryForm kind="village" />
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="section-dark py-16 md:py-20">
        <div className="container-content max-w-2xl mx-auto">
          <h2 className="font-display text-parchment text-h3 mb-10">Common questions</h2>
          <div className="space-y-6">
            {faqs.map((faq, i) => (
              <div key={faq.q} className="border-b border-border pb-6">
                <h3 className="font-display text-parchment text-lg mb-2">{faq.q}</h3>
                <p className="font-body text-parchment/85 text-base leading-relaxed">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
