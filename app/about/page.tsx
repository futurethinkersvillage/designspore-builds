import type { Metadata } from 'next'
import Image from 'next/image'
import CtaBand from '@/components/CtaBand'
import PageHero from '@/components/PageHero'

export const metadata: Metadata = {
  title: 'Our Story',
  description: 'Who we are, where we are, and what we are building at Wells Gray Golf & RV Resort in Clearwater, BC, Canada.',
}

export default function AboutPage() {
  return (
    <>
      <PageHero image="/images/gazebo-dawn.jpg" alt="Sunrise over the gazebo, with mist on the golf course" title="A place that welcomes people home" />
      <section className="section-light py-20 md:py-28">
        <div className="container-content grid md:grid-cols-12 gap-10 md:gap-16">
          <div className="md:col-span-7 space-y-6 body-lead text-stone">
            <p className="font-display text-2xl md:text-3xl leading-snug text-bark">
              Wells Gray Golf &amp; RV Resort is on 400 acres, 35 km up the Clearwater Valley and surrounded by Wells Gray Park.
            </p>
            <p>Families, golfers and campers have come here for decades. They find something that more famous places in BC no longer have: space. Trails you don&apos;t have to share. Waterfalls you sometimes have to yourself.</p>
            <p>We have run the resort for six seasons. In that time we added the glamping dome and the creekside sauna, and hosted weddings, workshops and a summer forest school.</p>
            <p>Now we are building a seasonal village on the same land. It is for remote workers, creative families, and people who want to come back to the same neighbours every summer.</p>
          </div>
          <div className="md:col-span-5 grid gap-4 content-start">
            <div className="relative h-[300px] rounded-lg overflow-hidden">
              <Image src="/images/PXL_20240728_033755893-EDIT-scaled.jpg" alt="Guests and staff at a long table in the gazebo" fill sizes="(max-width: 768px) 100vw, 40vw" className="object-cover" />
            </div>
            <div className="relative h-[300px] rounded-lg overflow-hidden">
              <Image src="/images/PXL_20230621_022025523.MP-EDIT-scaled.jpg" alt="Children playing in front of the gazebo at an event" fill sizes="(max-width: 768px) 100vw, 40vw" className="object-cover" />
            </div>
          </div>
        </div>
      </section>
      <CtaBand text="Come see it for yourself." />
    </>
  )
}
