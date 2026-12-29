import type { Metadata } from 'next'
import Link from 'next/link'
import GuestMap from '@/components/guest/GuestMap'
import Notices, { Text } from '@/components/guest/Notices'
import Question from '@/components/guest/Question'
import Offline from '@/components/guest/Offline'
import { assistantOn } from '@/lib/assistant'
import { siteMap } from '@/lib/booking/map-data'
import { PHONE, PHONE_HREF } from '@/lib/contact'
import { activeNotices, sections } from '@/lib/guest/guide'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Guest Guide', description: 'Arrival, WIFI, showers, firewood and the campground map for guests of Wells Gray Golf & RV Resort.' }

export default async function Guide() {
  const [notices, list, map] = await Promise.all([activeNotices(), sections().catch(() => []), siteMap()])
  return (
    <div className="container-content py-12 md:py-16">
      <h1 className="heading-h2">Guest guide</h1>
      <p className="body-lead text-parchment/85 mt-3 mb-3 max-w-prose">Open this page before you leave Clearwater. After that it works without signal.</p>
      <div className="mb-10 min-h-[1.5rem]"><Offline /></div>
      <Notices list={notices} />
      <p className="mb-10 flex flex-wrap gap-4"><Link href="/arrive" className="btn-ember min-h-[48px] text-base">Find my site</Link><a href={PHONE_HREF} className="btn-outline-parchment min-h-[48px] text-base">Call {PHONE}</a></p>
      <div className="grid md:grid-cols-2 gap-x-12 lg:gap-x-16 gap-y-10 font-body">{list.map(s => (
        <section key={s.id}><h2 className="font-display text-2xl mb-3">{s.title}</h2><div className="text-parchment/90 max-w-prose leading-relaxed"><Text text={s.body} /></div></section>
      ))}</div>
      {assistantOn() && <div className="mt-14"><Question /></div>}
      <h2 className="font-display text-2xl mt-14 mb-4">Campground map</h2>
      <GuestMap data={map} mine={[]} />
    </div>
  )
}
