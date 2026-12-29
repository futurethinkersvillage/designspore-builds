import Link from 'next/link'
import SubmitButton from '@/app/admin/SubmitButton'
import GuestMap from '@/components/guest/GuestMap'
import Notices from '@/components/guest/Notices'
import Offline from '@/components/guest/Offline'
import { siteMap } from '@/lib/booking/map-data'
import { LATE } from '@/lib/booking/reserve'
import { longDate, resortToday } from '@/lib/booking/season'
import { PHONE, PHONE_HREF } from '@/lib/contact'
import { activeNotices } from '@/lib/guest/guide'
import { currentPass, isHere, type Pass } from '@/lib/guest/pass'
import { askable, askedBy, type Asked } from '@/lib/guest/requests'
import { askAction, findAction, forgetAction, hereAction, takeBackAction } from './actions'

const NO: Record<string, string> = {
  match: 'We found no coming stay with that code and last name. The code is in your confirmation email.',
  wait: 'Too many tries. Wait 10 minutes, or call us.',
  offline: 'We cannot look up stays now. Try again in a minute, or call us.',
  here: 'That did not work. Try again on the day you arrive.',
  ask: 'We did not get your request. Try again, or call us.',
  empty: 'Choose something, or write your question.',
  many: 'You have many open requests. Wait for an answer, or call us.',
}
const input = 'w-full min-h-[48px] px-4 py-3 bg-white border border-bark/40 rounded text-bark text-base focus:border-rust outline-none'

export default async function Arrive({ searchParams: q }: { searchParams: { code?: string; no?: string; here?: string; asked?: string } }) {
  const [pass, notices] = await Promise.all([currentPass().catch(() => null), activeNotices()])
  const problem = q.no && NO[q.no] ? <p role="alert" className="mb-6 rounded border border-ember/60 bg-ember/10 p-4 max-w-prose font-body">{NO[q.no]}</p> : null
  return (
    <div className="container-content py-12 md:py-16">
      {pass ? <Stay pass={pass} q={q} problem={problem} notices={<Notices list={notices} />} /> : (
        <div className="max-w-md">
          <h1 className="heading-h2 mb-4">Find your site</h1>
          {problem}
          <p className="font-body mb-6 text-parchment/85 leading-relaxed">Use the code from your confirmation email. We show you your site on the map, also when the office is closed.</p>
          <form action={findAction} className="space-y-5 font-body">
            <label className="block"><span className="block text-sm font-semibold mb-1.5">Reservation code</span><input name="code" required maxLength={30} autoComplete="off" autoCapitalize="characters" defaultValue={q.code ?? ''} className={input} /></label>
            <label className="block"><span className="block text-sm font-semibold mb-1.5">Last name</span><input name="name" required maxLength={80} autoComplete="family-name" className={input} /></label>
            <SubmitButton>Find my site</SubmitButton>
          </form>
          <p className="font-body text-sm text-parchment/80 mt-8">{LATE}</p>
        </div>
      )}
    </div>
  )
}

async function Stay({ pass: p, q, problem, notices }: { pass: Pass; q: { here?: string; asked?: string }; problem: React.ReactNode; notices: React.ReactNode }) {
  const today = resortToday()
  const [map, here, things, asked] = await Promise.all([siteMap(), isHere(p), askable(), askedBy(p.code)])
  const sites = p.spots.flatMap(s => s.site ? [s.site] : [])
  const staying = p.spots.some(s => s.from <= today && s.to >= today)
  const soon = p.spots.some(s => s.from > today)
  return (
    <>
      <h1 className="heading-h2">Hello, {p.name.split(' ')[0]}</h1>
      <ul className="body-lead mt-3 mb-3 space-y-1">{p.spots.map((s, i) => <li key={i}><strong>{s.spot}</strong>, {longDate(s.from)} to {longDate(s.to)}</li>)}</ul>
      <div className="mb-8 min-h-[1.5rem]"><Offline /></div>
      {problem}
      {q.here && <p role="status" className="mb-8 rounded border border-parchment/40 p-4 max-w-prose font-body">Thank you. The office sees that you are here. Come and say hello in the morning.</p>}
      {notices}
      {staying && !here && (
        <section className="mb-10 rounded-lg bg-parchment text-bark p-6 max-w-2xl font-body">
          <h2 className="font-display text-xl">Is the office closed?</h2>
          <p className="mt-2 mb-5">{sites.length ? `Go to site ${sites.join(' and ')}.` : 'Find your name and spot on the office door.'} Tell us that you are here, and check in at the office the next morning.</p>
          <form action={hereAction}><SubmitButton>I am here</SubmitButton></form>
        </section>
      )}
      {sites.length > 0 && <section className="mb-12"><h2 className="font-display text-2xl mb-4">Your site on the map</h2><GuestMap data={map} mine={sites} /></section>}
      <div className="grid lg:grid-cols-2 gap-10 lg:gap-16 items-start font-body">
        <section id="ask" className="scroll-mt-28">
          <h2 className="font-display text-2xl mb-3">Ask the office</h2>
          {q.asked && <p role="status" className="mb-5 rounded border border-parchment/40 p-4">We have your request. The answer comes on this page.</p>}
          {staying || soon ? (
            <form key={asked.length} action={askAction} className="rounded-lg bg-parchment text-bark p-6 space-y-4">
              <label className="block"><span className="block text-sm font-semibold mb-1.5">What do you want?</span>
                <select name="item" className={input}><option value="">A question, or a problem</option>{things.map(t => <option key={t.item} value={t.item}>{t.name}, ${(t.price / 100).toFixed(2)}</option>)}</select></label>
              <div className="grid grid-cols-2 gap-4">
                <label className="block"><span className="block text-sm font-semibold mb-1.5">How many</span><input name="qty" type="number" min={1} max={20} defaultValue={1} className={input} /></label>
                <label className="block"><span className="block text-sm font-semibold mb-1.5">When</span><input name="wanted" maxLength={120} placeholder="Tonight at 7" className={input} /></label>
              </div>
              <label className="block"><span className="block text-sm font-semibold mb-1.5">Message (optional)</span><textarea name="note" rows={3} maxLength={1000} className={input} /></label>
              <SubmitButton>Send</SubmitButton>
              <p className="text-sm text-bark/80">Prices are without GST. You pay later, at the office or with your balance. For something urgent, call {PHONE}.</p>
            </form>
          ) : <p>Your stay is over. Thank you for your visit.</p>}
          {asked.length > 0 && <ul className="mt-6 divide-y divide-parchment/15 border-y border-parchment/15">{asked.map(a => <Request key={a.id} a={a} />)}</ul>}
        </section>
        <section>
          <h2 className="font-display text-2xl mb-3">Good to know</h2>
          <p className="text-parchment/90">{LATE}</p>
          <p className="mt-5 flex flex-wrap gap-4"><Link href="/guide" className="btn-outline-parchment min-h-[48px]">Guest guide</Link><a href="https://www.google.com/maps/dir/?api=1&destination=51.9397,-120.0490" target="_blank" rel="noopener noreferrer" className="btn-outline-parchment min-h-[48px]">Directions</a><a href={PHONE_HREF} className="btn-outline-parchment min-h-[48px]">Call the office</a></p>
          <form action={forgetAction} className="mt-8"><button className="text-sm underline underline-offset-4 min-h-[44px]">This is not my stay</button></form>
        </section>
      </div>
    </>
  )
}

const STATE = { new: 'The office has not answered yet.', done: 'Done.', declined: 'Sorry, we cannot do this.', cancelled: '' }
function Request({ a }: { a: Asked }) {
  return (
    <li className="py-4 flex flex-wrap justify-between gap-3">
      <div className="min-w-0"><p className="font-semibold">{a.price ? `${a.qty} x ${a.what}` : a.what}{a.wanted && `, ${a.wanted}`}</p>{a.note && <p className="text-parchment/80 break-words">{a.note}</p>}<p className="mt-1">{a.reply ?? STATE[a.status]}{a.billed && ' It is on your bill.'}</p></div>
      {a.status === 'new' && <form action={takeBackAction}><input type="hidden" name="id" value={a.id} /><button className="text-sm underline underline-offset-4 min-h-[44px]">Take back</button></form>}
    </li>
  )
}
