import Link from 'next/link'
import type { Staff } from '@/lib/admin/auth'
import { paymentsMode } from '@/lib/pay/stripe'
import { signOut } from './actions'

export const field = 'w-full min-h-[48px] px-4 py-3 bg-white border border-bark/40 rounded text-bark font-body text-base focus:border-rust outline-none'
export type Search = Record<string, string | string[] | undefined>
export const one = (q: Search, k: string) => { const v = q[k]; return (Array.isArray(v) ? v[0] : v) ?? '' }

/** The bar, the result of the last button, and the page. */
export function Desk({ staff, q, children }: { staff: Staff; q: Search; children: React.ReactNode }) {
  const own = paymentsMode() !== 'off'
  const links = [['/admin', 'Today'], ...(own ? [['/admin/find', 'Find'], ['/admin/new', 'New booking']] : []), ['/admin/members', 'Members'], ['/admin/more', 'More']]
  const [ok, problem] = [one(q, 'ok'), one(q, 'problem')]
  return (
    <>
      <header className="bg-navy text-parchment">
        <div className="container-content py-2 flex flex-wrap items-center gap-x-6">
          <p className="font-display text-lg">Resort desk</p>
          <nav aria-label="Desk" className="order-last md:order-none w-full md:w-auto flex gap-x-5 overflow-x-auto whitespace-nowrap">
            {links.map(([href, label]) => <Link key={href} href={href} className="min-h-[44px] inline-flex items-center underline-offset-4 hover:underline">{label}</Link>)}
          </nav>
          <form action={signOut} className="ml-auto"><button className="min-h-[44px] text-sm underline-offset-4 hover:underline">Sign out<span className="hidden md:inline"> {staff.name}</span></button></form>
        </div>
      </header>
      {paymentsMode() === 'test' && <p role="note" className="bg-bark text-parchment text-sm text-center px-6 py-2">Test mode: no money moves here.</p>}
      <div className="container-content py-8 md:py-10">
        {ok && <p role="status" className="mb-6 rounded border border-forest bg-forest/10 p-4">{ok}</p>}
        {problem && <p role="alert" className="mb-6 rounded border border-rust bg-rust/10 p-4 font-semibold">{problem}</p>}
        {children}
      </div>
    </>
  )
}

export function Label({ text, children }: { text: string; children: React.ReactNode }) {
  return <label className="block"><span className="block text-sm font-semibold mb-1.5">{text}</span>{children}</label>
}

export function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="rounded-lg bg-white border border-bark/15 p-5 md:p-6"><h2 className="font-display text-xl mb-4">{title}</h2>{children}</section>
}
