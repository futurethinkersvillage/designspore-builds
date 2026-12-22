'use client'

import Link from 'next/link'
import { useState } from 'react'
import { ANIMAL_FEE } from '@/lib/booking/catalog'
import { money, priceStay, tripQuery, type Animals } from '@/lib/booking/trip'
import type { Trip } from '@/lib/booking/types'

interface Item { item: number; name: string; note: string; per: 'each' | 'person'; price: number; open: boolean; max: number }
interface Props {
  slug: string; trip: Trip; item: number; site: number | null; nightly: number; stayName: string
  animals: Animals; limits: Animals
  picked: Record<number, number>
  groups: { group: string; items: Item[] }[]
  office: { name: string; price: number }[]
}

export default function ExtrasPicker({ slug, trip, item, site, nightly, stayName, animals, limits, picked, groups, office }: Props) {
  const [qty, setQty] = useState<Record<number, number>>(picked)
  const [pack, setPack] = useState(animals)
  const chosen = groups.flatMap(g => g.items).filter(e => qty[e.item] > 0).map(e => ({ ...e, qty: qty[e.item] }))
  const p = priceStay({ slug, nightly, nights: trip.nights, guests: trip.guests, ...pack, extras: chosen })
  const next = `/book/${slug}/review?${tripQuery(trip, { item, site, ...pack, extras: chosen.map(e => `${e.item}:${e.qty}`).join(',') })}`

  return (
    <div className="grid lg:grid-cols-[1fr_21rem] gap-8 lg:gap-12 items-start">
      <div className="space-y-10 min-w-0">
        {groups.map(g => (
          <section key={g.group} aria-labelledby={g.group}>
            <h2 id={g.group} className="font-display text-2xl mb-2">{g.group}</h2>
            <ul className="divide-y divide-parchment/15 border-y border-parchment/15">
              {g.items.map(e => (
                <li key={e.item} className="flex items-center justify-between gap-4 py-4 font-body">
                  <div>
                    <p className="text-parchment">{e.name}</p>
                    <p className="text-parchment/80 text-sm mt-0.5">{money(e.price)}{e.per === 'person' ? ' a person' : ''}{e.note && ` · ${e.note}`}</p>
                  </div>
                  {e.open
                    ? <Stepper name={e.name} max={e.max} value={qty[e.item] ?? 0} onChange={v => setQty({ ...qty, [e.item]: v })} />
                    : <span className="text-sm text-parchment/75 shrink-0">Not free on your dates</span>}
                </li>
              ))}
            </ul>
          </section>
        ))}
        {(limits.pets > 0 || limits.horses > 0) && (
          <section aria-labelledby="animals">
            <h2 id="animals" className="font-display text-2xl mb-2">Animals</h2>
            <ul className="divide-y divide-parchment/15 border-y border-parchment/15">
              {([['pets', 'Dog', 'Two at most.'], ['horses', 'Extra horse', 'Your price includes one horse and its corral.']] as const).filter(([k]) => limits[k] > 0).map(([k, name, note]) => (
                <li key={k} className="flex items-center justify-between gap-4 py-4 font-body">
                  <div><p>{name}</p><p className="text-parchment/80 text-sm mt-0.5">{money(ANIMAL_FEE)} a night · {note}</p></div>
                  <Stepper name={name} max={limits[k]} value={pack[k]} onChange={v => setPack({ ...pack, [k]: v })} />
                </li>
              ))}
            </ul>
          </section>
        )}
        {office.length > 0 && (
          <section aria-labelledby="office">
            <h2 id="office" className="font-display text-2xl mb-2">At the office</h2>
            <p className="font-body text-parchment/85">Buy these when you arrive: {office.map(o => `${o.name.toLowerCase()} ${money(o.price)}`).join(', ')}.</p>
          </section>
        )}
      </div>
      <aside className="lg:sticky lg:top-44 rounded-lg border border-parchment/20 bg-parchment/5 p-5 md:p-6 font-body">
        <h2 className="font-display text-xl mb-4">{stayName}</h2>
        <dl className="space-y-2 text-sm">
          <Line k={`${trip.nights} ${trip.nights === 1 ? 'night' : 'nights'}`} v={money(p.stay)} />
          {p.guestFee > 0 && <Line k={`${p.extraGuests} extra ${p.extraGuests === 1 ? 'guest' : 'guests'}`} v={money(p.guestFee)} />}
          {p.petFee > 0 && <Line k={`${pack.pets} ${pack.pets === 1 ? 'dog' : 'dogs'}`} v={money(p.petFee)} />}
          {p.horseFee > 0 && <Line k={`${pack.horses} extra ${pack.horses === 1 ? 'horse' : 'horses'}`} v={money(p.horseFee)} />}
          {chosen.map(e => <Line key={e.item} k={`${e.qty} × ${e.name}`} v={money(e.qty * e.price)} />)}
          <div className="flex justify-between pt-3 mt-3 border-t border-parchment/20 text-base font-semibold"><dt>Subtotal</dt><dd aria-live="polite">{money(p.subtotal)}</dd></div>
        </dl>
        <Link href={next} className="btn-ember w-full justify-center mt-5 min-h-[48px]">{chosen.length || pack.pets || pack.horses ? 'Continue' : 'Skip extras'}</Link>
      </aside>
    </div>
  )
}

function Line({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between gap-4"><dt className="text-parchment/80">{k}</dt><dd className="shrink-0">{v}</dd></div>
}

function Stepper({ name, value, max, onChange }: { name: string; value: number; max: number; onChange: (v: number) => void }) {
  const b = 'w-11 h-11 grid place-items-center text-lg text-parchment hover:bg-parchment/10 disabled:opacity-40'
  return (
    <div className="flex items-center rounded border border-parchment/30 shrink-0" role="group" aria-label={name}>
      <button type="button" className={b} aria-label={`Remove one ${name}`} disabled={value === 0} onClick={() => onChange(value - 1)}>−</button>
      <span className="w-7 text-center tabular-nums" aria-live="polite">{value}</span>
      <button type="button" className={b} aria-label={`Add one ${name}`} disabled={value >= max} onClick={() => onChange(value + 1)}>+</button>
    </div>
  )
}
