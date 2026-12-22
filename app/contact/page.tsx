import type { Metadata } from 'next'
import InquiryForm from '@/components/InquiryForm'
import { EMAIL, PHONE, PHONE_HREF } from '@/lib/contact'

export const metadata: Metadata = {
  title: 'Contact',
  description: 'Call, email or write to Wells Gray Golf & RV Resort, 6624 Clearwater Valley Road, Clearwater, BC, Canada.',
}

// The address is not in most map databases, so the pin uses coordinates.
const PIN = '51.9397,-120.0490'

export default function ContactPage() {
  return (
    <>
      <section className="section-light pt-32 md:pt-40 pb-16 md:pb-24 before:absolute before:inset-x-0 before:top-0 before:h-16 md:before:h-20 before:bg-navy">
        <div className="container-content grid md:grid-cols-12 gap-12 md:gap-16">
          <div className="md:col-span-5">
            <h1 className="heading-display">Talk to us</h1>
            <p className="font-body text-stone mt-6">The fastest way is to call.</p>
            <a href={PHONE_HREF} className="block font-display text-3xl mt-1 hover:underline underline-offset-4">{PHONE}</a>
            <a href={`mailto:${EMAIL}`} className="block font-body text-lg mt-4 underline underline-offset-4 break-words">{EMAIL}</a>
            <address className="not-italic font-body text-lg mt-8 leading-relaxed">
              6624 Clearwater Valley Road<br />Clearwater, BC, Canada
            </address>
            <p className="font-body text-stone mt-4 max-w-prose">
              From Highway 5 in Clearwater, drive 35 km up Clearwater Valley Road. It takes about 40 minutes. Phone signal is weak in the valley, so save the map before you leave town.
            </p>
            <p className="font-body text-stone mt-4">Open May 1 to October 10.</p>
          </div>
          <div className="md:col-span-7">
            <h2 className="heading-h3 mb-6">Send a message</h2>
            <InquiryForm kind="contact" />
          </div>
        </div>
      </section>
      <section className="section-dark py-12 md:py-16">
        <div className="container-content">
          <iframe src={`https://www.google.com/maps?q=${PIN}&z=10&output=embed`} title="Map of Clearwater Valley with the resort marked" loading="lazy"
            referrerPolicy="no-referrer-when-downgrade" className="w-full h-[380px] rounded-lg border-0" />
          <a href={`https://www.google.com/maps/dir/?api=1&destination=${PIN}`} target="_blank" rel="noopener noreferrer" className="btn-outline-parchment mt-5">Get directions</a>
        </div>
      </section>
    </>
  )
}
