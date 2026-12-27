import Link from 'next/link'
import { longDate } from '@/lib/booking/season'

/** A plain message in place of a result: closed, sold out, or can't check. */
export default function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div role="status" className="border border-ember/50 bg-ember/10 rounded-lg p-5 md:p-6 max-w-prose">
      <p className="font-display text-parchment text-xl mb-2">{title}</p>
      <div className="font-body text-parchment/85 text-base leading-relaxed">{children}</div>
    </div>
  )
}

export function CantCheck() {
  return (
    <Notice title="We can't check availability right now">
      The reservation system did not answer. Try again in a minute, or call us at{' '}
      <a href="tel:+12506740009" className="underline underline-offset-4">(250) 674-0009</a> and we will book for you.
    </Notice>
  )
}

export function NotOpen({ day }: { day: string }) {
  return (
    <Notice title={`You can book this season from ${longDate(day)}`}>
      Members can book earlier. <Link href="/member" className="underline underline-offset-4">Sign in</Link> if you are a member.
    </Notice>
  )
}
