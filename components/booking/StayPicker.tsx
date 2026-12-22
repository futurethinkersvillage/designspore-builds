'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { fits, siteState, sortForDisplay } from '@/lib/booking/fit'
import { money, priceStay, tripQuery } from '@/lib/booking/trip'
import {
  EQUIPMENT_LABELS, SLIDE_LABELS,
  type Equipment, type EquipmentType, type LiveItem, type SiteMapData, type SiteRow, type SlideOuts, type Trip,
} from '@/lib/booking/types'

const SiteMap = dynamic(() => import('./SiteMap'), {
  ssr: false,
  loading: () => <p className="h-full grid place-items-center text-parchment/75 font-body text-sm">Loading the map…</p>,
})

interface Option { item: number; name: string; note: string; live: LiveItem | null }
interface Props {
  slug: string
  kind: 'rv' | 'tent' | 'lodging'
  trip: Trip
  options: Option[]
  sites: SiteRow[]
  map: SiteMapData | null
  initialSite: number | null
}

export default function StayPicker({ slug, kind, trip, options, sites, map, initialSite }: Props) {
  const bookable = options.filter(o => o.live?.status === 'open')
  const [item, setItem] = useState(bookable[0].item)
  const [rig, setRig] = useState<Equipment>({ type: null, lengthFt: null, slideOuts: 'none' })
  const [site, setSite] = useState<number | null>(() => (sites.some(s => s.number === initialSite && s.free) ? initialSite : null))
  const [view, setView] = useState<'list' | 'map'>('list')

  // The map needs room and a pointer. Phones start on the list.
  useEffect(() => { if (window.matchMedia('(min-width: 768px)').matches) setView('map') }, [])

  const ordered = useMemo(() => sortForDisplay(sites, rig), [sites, rig])
  const free = sites.filter(s => siteState(s, rig, null) === 'available').length

  function changeRig(next: Equipment) {
    setRig(next)
    try { sessionStorage.setItem('wgr-rig', JSON.stringify(next)) } catch { /* private window */ }
    const s = sites.find(x => x.number === site)
    if (s && !fits(s, next).ok) setSite(null)
  }

  const option = options.find(o => o.item === item)!
  const nightly = sites.find(s => s.number === site)?.nightly ?? option.live!.nightly
  const price = priceStay({ slug, nightly, nights: trip.nights, guests: trip.guests })
  const next = `/book/${slug}/extras?${tripQuery(trip, { item, site })}`

  return (
    <div className="grid lg:grid-cols-[1fr_21rem] gap-8 lg:gap-12 items-start">
      <div className="min-w-0 space-y-10">
        {options.length > 1 && (
          <fieldset>
            <legend className="font-display text-2xl mb-4">Which one?</legend>
            <div className="space-y-3">
              {options.map(o => {
                const ok = o.live?.status === 'open'
                return (
                  <label key={o.item} className={`flex items-start gap-4 p-4 rounded-lg border ${ok ? 'cursor-pointer hover:border-parchment/50' : 'opacity-60'} ${item === o.item ? 'border-ember bg-ember/10' : 'border-parchment/20'}`}>
                    <input type="radio" name="option" checked={item === o.item} disabled={!ok} onChange={() => setItem(o.item)} className="mt-1.5 accent-ember w-4 h-4" />
                    <span className="flex-1 font-body">
                      <span className="block text-parchment font-semibold">{o.name}</span>
                      <span className="block text-parchment/80 text-sm mt-0.5">{o.note}</span>
                    </span>
                    <span className="font-body text-right shrink-0">
                      <span className="block text-parchment">{o.live ? money(o.live.nightly) : ''}</span>
                      <span className="block text-parchment/75 text-sm">{!ok ? 'Booked' : o.live!.left !== null && o.live!.left <= 3 ? `${o.live!.left} left` : 'a night'}</span>
                    </span>
                  </label>
                )
              })}
            </div>
          </fieldset>
        )}

        {sites.length > 0 && kind === 'rv' && (
          <section aria-labelledby="rig">
            <h2 id="rig" className="font-display text-2xl">Your RV</h2>
            <p className="font-body text-parchment/80 text-sm mt-1 mb-4">Tell us the size. We mark the sites that are too small.</p>
            <div className="grid sm:grid-cols-3 gap-3">
              <Pick label="Type" value={rig.type ?? ''} onChange={v => changeRig({ ...rig, type: (v || null) as EquipmentType | null })}
                options={[['', 'Choose…'], ...Object.entries(EQUIPMENT_LABELS)]} />
              <label className="block font-body">
                <span className="block text-sm text-parchment/80 mb-1">Total length (ft)</span>
                <input type="number" inputMode="numeric" min={8} max={60} placeholder="For example 28" value={rig.lengthFt ?? ''}
                  onChange={e => { const n = Number(e.target.value); changeRig({ ...rig, lengthFt: n > 0 ? Math.min(n, 99) : null }) }} className={field} />
              </label>
              <Pick label="Slide-outs" value={rig.slideOuts} onChange={v => changeRig({ ...rig, slideOuts: v as SlideOuts })} options={Object.entries(SLIDE_LABELS)} />
            </div>
          </section>
        )}

        {sites.length > 0 && (
          <section aria-labelledby="site">
            <div className="flex flex-wrap items-end justify-between gap-3 mb-3">
              <div>
                <h2 id="site" className="font-display text-2xl">Your site</h2>
                <p className="font-body text-parchment/80 text-sm mt-1" aria-live="polite">
                  {free} {free === 1 ? 'site is' : 'sites are'} free{rig.lengthFt || rig.slideOuts !== 'none' ? ' and fit your RV' : ' on your dates'}.
                </p>
              </div>
              <div className="flex rounded border border-parchment/30 overflow-hidden font-body text-sm" role="group" aria-label="View">
                {(['list', 'map'] as const).map(v => (
                  <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}
                    className={`min-h-[44px] px-5 ${view === v ? 'bg-parchment text-bark font-semibold' : 'text-parchment hover:bg-parchment/10'}`}>
                    {v === 'list' ? 'List' : 'Map'}
                  </button>
                ))}
              </div>
            </div>

            {view === 'map' && map ? (
              <>
                <div className="h-[460px] md:h-[600px] rounded-lg overflow-hidden border border-parchment/20 isolate">
                  <SiteMap data={map} sites={sites} equipment={rig} selected={site} onSelect={setSite} />
                </div>
                <ul className="flex flex-wrap gap-x-5 gap-y-2 mt-3 font-body text-sm text-parchment/80">
                  {([['#057C34', 'Free'], ['#C4703A', 'Your choice'], ['#4A2E1C', 'Too small'], ['#1C1A14', 'Booked']] as const).map(([c, l]) => (
                    <li key={l} className="flex items-center gap-2"><span className="w-4 h-3 rounded-sm border border-parchment/60" style={{ background: c }} />{l}</li>
                  ))}
                </ul>
              </>
            ) : (
              <ul className="grid grid-cols-2 xl:grid-cols-3 gap-2">
                {ordered.map(s => {
                  const st = siteState(s, rig, site)
                  const can = st === 'available' || st === 'selected'
                  return (
                    <li key={s.number}>
                      <button type="button" disabled={!can} aria-pressed={st === 'selected'} onClick={() => setSite(st === 'selected' ? null : s.number)}
                        className={`w-full h-full min-h-[60px] flex flex-col justify-center px-4 py-2 rounded border text-left font-body text-sm ${
                          st === 'selected' ? 'border-ember bg-ember/20' : can ? 'border-parchment/25 hover:border-parchment/60' : 'border-parchment/10 text-parchment/60'}`}>
                        <span className={can ? 'text-parchment font-semibold' : ''}>Site {s.number}</span>
                        <span className={can ? 'text-parchment/80' : ''}>
                          {st === 'selected' ? 'Your choice' : st === 'taken' ? 'Booked' : st === 'no-fit' ? fits(s, rig).reason : s.maxLengthFt ? `Up to ${s.maxLengthFt} ft` : 'Ask us for the length'}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
            <p className="font-body text-parchment/75 text-sm mt-4 max-w-prose">
              Lengths are approximate. We do our best to give you the site you ask for, and confirm it when you arrive.
            </p>
          </section>
        )}
      </div>

      <aside id="total" className="lg:sticky lg:top-44 rounded-lg border border-parchment/20 bg-parchment/5 p-5 md:p-6 font-body">
        <h2 className="font-display text-xl mb-4">{site ? `Site ${site}` : option.name}</h2>
        <dl className="space-y-2 text-sm">
          <Line k={`${money(nightly)} × ${trip.nights} ${trip.nights === 1 ? 'night' : 'nights'}`} v={money(price.stay)} />
          {price.extraGuests > 0 && <Line k={`${price.extraGuests} extra ${price.extraGuests === 1 ? 'guest' : 'guests'}`} v={money(price.guestFee)} />}
          <div className="flex justify-between pt-3 mt-3 border-t border-parchment/20 text-base font-semibold"><dt>Subtotal</dt><dd>{money(price.subtotal)}</dd></div>
        </dl>
        <Link href={next} className="btn-ember w-full justify-center mt-5 min-h-[48px]">{sites.length && !site ? 'Continue without a site' : 'Continue'}</Link>
        {sites.length > 0 && !site && <p className="text-sm text-parchment/80 mt-3">Choose a site, or let us pick a good one for you.</p>}
        {sites.length === 0 && kind !== 'lodging' && <p className="text-sm text-parchment/80 mt-3">We show you to your spot when you arrive.</p>}
      </aside>

      {/* On a phone the total and the next step stay in reach of a thumb. */}
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 bg-bark border-t border-parchment/25 px-6 py-3 flex items-center justify-between gap-4 font-body pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <p className="text-sm leading-tight min-w-0">
          <span className="block truncate text-parchment/85">{site ? `Site ${site}` : option.name}</span>
          <span className="block text-lg font-semibold">{money(price.subtotal)}</span>
        </p>
        <Link href={next} className="btn-ember min-h-[48px] shrink-0">Continue</Link>
      </div>
    </div>
  )
}

const field = 'w-full min-h-[44px] bg-bark border border-parchment/30 rounded px-3 text-parchment text-base sm:text-sm focus:border-ember outline-none'

function Pick({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: string[][] }) {
  return (
    <label className="block font-body">
      <span className="block text-sm text-parchment/80 mb-1">{label}</span>
      <select value={value} onChange={e => onChange(e.target.value)} className={field}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  )
}

function Line({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between gap-4"><dt className="text-parchment/80">{k}</dt><dd>{v}</dd></div>
}
