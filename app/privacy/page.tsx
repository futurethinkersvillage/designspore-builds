import type { Metadata } from 'next'
import { assistantOn } from '@/lib/assistant'
import { EMAIL, PHONE } from '@/lib/contact'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Privacy', description: 'What Wells Gray Golf & RV Resort keeps about you, and why.' }

const parts = (): [string, string[]][] => [
  ['When you reserve', ['We keep your name, email address, phone number, dates, and what you told us about your RV and your animals. We need these to give you your site, to reach you, and to keep our accounts.', 'Your card details go to Stripe, a payment company. We never see your card number.']],
  ['When you look at this website', ['We count which pages people open, how long they stay, which dates they look for, and which website sent them. This shows us what is hard to find, and which dates are full.', 'We use two cookies for this, on our own server only. We do not keep your IP address, we do not sell this information, and we do not use it for advertising on other websites. We delete it after 14 months.', 'If your browser sends a "do not track" signal, we count the page but not the person.']],
  ['When you find your site or sign in', ['A cookie on your phone remembers your stay or your account. Your position on the map stays on your phone. We do not receive it.']],
  ...(assistantOn() ? [['When you ask the computer a question', ['Your question goes to Anthropic, the company that makes the AI. We do not keep the question. Do not write your name or your reservation code there.']] as [string, string[]]] : []),
  ['Who helps us', ['Checkfront keeps our reservations. Stripe takes payments. Resend sends our email. Google shows the map on the contact page. Our server, and some of these companies, are outside Canada, mostly in the United States.']],
  ['What you can ask', [`You can ask to see, correct or delete what we have about you. Write to ${EMAIL} or call ${PHONE}. Tax law says that we must keep some payment records.`]],
]

export default function Privacy() {
  return (
    <section className="section-light pt-32 md:pt-40 pb-16 md:pb-24 before:absolute before:inset-x-0 before:top-0 before:h-16 md:before:h-20 before:bg-navy">
      <div className="container-content font-body">
        <h1 className="heading-display mb-10">Privacy</h1>
        <div className="space-y-10 max-w-prose">{parts().map(([title, text]) => <section key={title}><h2 className="heading-h3 mb-3">{title}</h2>{text.map(t => <p key={t} className="mt-3 leading-relaxed">{t}</p>)}</section>)}</div>
      </div>
    </section>
  )
}
