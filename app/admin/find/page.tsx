import Link from 'next/link'
import { requireStaff } from '@/lib/admin/auth'
import { findStays } from '@/lib/admin/desk'
import { shortDate } from '@/lib/booking/trip'
import { Desk, Label, field, one, type Search } from '../ui'

export default async function Find({ searchParams: q }: { searchParams: Search }) {
  const staff = await requireStaff()
  const text = one(q, 'q').trim().slice(0, 100)
  const found = text.length >= 2 ? await findStays(text) : []
  return (
    <Desk staff={staff} q={q}>
      <h1 className="heading-h2 mb-5">Find a stay</h1>
      <form className="flex flex-wrap items-end gap-3 mb-8 max-w-xl">
        <div className="grow"><Label text="Name, phone, email or code"><input name="q" defaultValue={text} required minLength={2} className={field} /></Label></div>
        <button className="btn-ember min-h-[48px] text-base">Find</button>
      </form>
      {text && (found.length === 0 ? <p>We found no stay on this site. Older stays are in Checkfront.</p> : (
        <ul className="rounded-lg bg-white border border-bark/15 divide-y divide-bark/15">{found.map(r => (
          <li key={r.id} className="p-4"><Link href={`/admin/stay/${r.id}`} className="font-semibold underline underline-offset-4">{r.name}, {r.code}</Link>
            <p className="mt-1">{r.spot}, {shortDate(r.from)} to {shortDate(r.to)} {r.from.slice(0, 4)}. {r.status.replace('_', ' ')}</p></li>
        ))}</ul>
      ))}
    </Desk>
  )
}
