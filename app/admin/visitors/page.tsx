import Link from 'next/link'
import { requireStaff } from '@/lib/admin/auth'
import { report } from '@/lib/admin/visitors'
import { longDate, resortToday } from '@/lib/booking/season'
import { shortDate } from '@/lib/booking/trip'
import { Card, Desk, one, type Search } from '../ui'

const PERIODS = [7, 30, 90, 365]
const time = (s: number | null) => s === null ? '' : s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`
const month = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString('en-CA', { month: 'long', year: 'numeric', timeZone: 'UTC' })

export default async function Visitors({ searchParams: q }: { searchParams: Search }) {
  const staff = await requireStaff()
  const days = PERIODS.includes(Number(one(q, 'days'))) ? Number(one(q, 'days')) : 30
  const r = await report(days, resortToday())
  const max = Math.max(1, ...r.days.map(d => d.n))
  const best = r.days.reduce((a, b) => (b.n > a.n ? b : a), r.days[0])
  return (
    <Desk staff={staff} q={q}>
      <h1 className="heading-h2 mb-4">Website visitors</h1>
      <nav aria-label="Period" className="flex flex-wrap gap-2 mb-8">{PERIODS.map(d => <Link key={d} href={`/admin/visitors?days=${d}`} aria-current={d === days ? 'page' : undefined} className={`min-h-[44px] px-4 inline-flex items-center rounded border ${d === days ? 'bg-navy text-parchment border-navy' : 'border-bark/40'}`}>{d === 365 ? '1 year' : `${d} days`}</Link>)}</nav>
      {r.visits === 0 && r.quiet === 0 ? <p>No visits were counted in this time.</p> : <>
        <dl className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">{([['Visits', r.visits], ['People', r.people], ['Pressed on the phone number', r.calls], ['Pressed on the email address', r.mails]] as const).map(([k, v]) => (
          <div key={k} className="rounded-lg bg-white border border-bark/15 p-4 flex flex-col-reverse justify-end"><dt className="text-sm text-bark/80">{k}</dt><dd className="font-display text-3xl">{v.toLocaleString('en-CA')}</dd></div>
        ))}</dl>
        {r.quiet > 0 && <p className="mb-8 text-sm text-bark/80">Another {r.quiet} pages were opened by people who asked not to be tracked. They are only in the page list.</p>}
        <div className="grid lg:grid-cols-2 gap-8 items-start">
          <div className="lg:col-span-2"><Card title="Visits for each day">
            <div className="flex items-end h-40 border-b border-bark/30" aria-hidden="true">{r.days.map(d => (
              <div key={d.day} className="group relative flex-1 h-full flex items-end justify-center px-px hover:bg-bark/5">
                <div className="w-full max-w-[24px] rounded-t bg-navy group-hover:bg-rust" style={{ height: d.n ? `max(3px, ${d.n / max * 100}%)` : 0 }} />
                <span className="hidden group-hover:block absolute bottom-full mb-1 z-10 whitespace-nowrap rounded bg-bark text-parchment text-sm px-2 py-1 pointer-events-none">{shortDate(d.day)}: {d.n}</span>
              </div>
            ))}</div>
            <p className="flex justify-between text-sm text-bark/80 mt-2"><span>{shortDate(r.days[0].day)}</span><span>{shortDate(r.days.at(-1)!.day)}</span></p>
            <p className="mt-2">Most visits: {best.n}, on {longDate(best.day)}.</p>
          </Card></div>
          <Card title="From a visit to a stay"><Bars rows={r.steps.map(s => ({ ...s, of: r.steps[0].n }))} /><p className="text-sm text-bark/80 mt-4">Each line counts visits. The last line counts stays, because a guest can pay later.</p></Card>
          <Card title="Where visits come from"><Bars rows={r.sources.map(s => ({ ...s, of: r.visits, more: s.booked ? `${s.booked} went to pay` : '' }))} /></Card>
          <Card title="Months that people want">{r.dates.length === 0 ? <p>Nobody looked for dates yet.</p> : <Bars rows={r.dates.map(d => ({ name: month(d.month), n: d.n, of: Math.max(...r.dates.map(x => x.n)), share: false, more: d.full ? `${d.full} times everything was full` : '' }))} />}</Card>
          <Card title="Full dates that people looked for">{r.full.length === 0 ? <p>Nobody looked for dates that were full.</p> : <><ul className="divide-y divide-bark/15">{r.full.map(d => <li key={d.from + d.to} className="py-2 flex justify-between gap-4"><span>{shortDate(d.from)} to {shortDate(d.to)}</span><span>{d.n} {d.n === 1 ? 'visit' : 'visits'}</span></li>)}</ul><p className="text-sm text-bark/80 mt-3">You could sell more on these dates.</p></>}</Card>
          <div className="lg:col-span-2"><Card title="Pages"><div className="overflow-x-auto"><table className="w-full text-left">
            <thead className="text-sm text-bark/80"><tr><th className="py-2 pr-4 font-semibold">Page</th><th className="py-2 px-4 font-semibold text-right">Opened</th><th className="py-2 px-4 font-semibold text-right">Normal time</th><th className="py-2 pl-4 font-semibold text-right">Scrolled</th></tr></thead>
            <tbody className="divide-y divide-bark/15 tabular-nums">{r.pages.map(p => <tr key={p.path}><td className="py-2 pr-4">{p.path === '/' ? 'Home' : p.path}</td><td className="py-2 px-4 text-right">{p.n}</td><td className="py-2 px-4 text-right whitespace-nowrap">{time(p.seconds)}</td><td className="py-2 pl-4 text-right">{p.scroll === null ? '' : `${p.scroll}%`}</td></tr>)}</tbody>
          </table></div></Card></div>
          <Card title="Devices"><Bars rows={r.devices.map(d => ({ name: d.name[0].toUpperCase() + d.name.slice(1), n: d.n, of: r.visits }))} /></Card>
        </div>
      </>}
    </Desk>
  )
}

/** One colour, and the number is always written, so nobody has to guess from the length. */
function Bars({ rows }: { rows: { name: string; n: number; of: number; share?: boolean; more?: string }[] }) {
  return (
    <ul className="space-y-3">{rows.map(r => (
      <li key={r.name}>
        <p className="flex justify-between gap-4"><span className="break-words min-w-0">{r.name}</span><span className="tabular-nums whitespace-nowrap">{r.n.toLocaleString('en-CA')}{r.share !== false && r.of > 0 && <span className="text-bark/80"> · {Math.round(r.n / r.of * 100)}%</span>}</span></p>
        <div className="h-2 mt-1 rounded-r bg-bark/10" aria-hidden="true"><div className="h-2 rounded-r bg-navy" style={{ width: `${Math.min(100, r.of ? r.n / r.of * 100 : 0)}%` }} /></div>
        {r.more && <p className="text-sm text-bark/80 mt-0.5">{r.more}</p>}
      </li>
    ))}</ul>
  )
}
