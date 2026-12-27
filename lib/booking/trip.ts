import { ANIMAL_FEE, GST, INCLUDED_GUESTS, allExtras, animalLimits, extraGuestFee } from './catalog'
import { addDays, isIsoDate, resortToday } from './season'
import type { Trip } from './types'

export type Query = Record<string, string | string[] | undefined>
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

/** Every booking page reads the trip through here, so bad links can't get in. */
export function readTrip(q: Query, today = resortToday()): Trip {
  const from = one(q.from)
  const to = one(q.to)
  const g = Math.trunc(Number(one(q.guests)))
  const guests = g >= 1 && g <= 6 ? g : 2
  if (!isIsoDate(from) || !isIsoDate(to) || to <= from || from < today || to > addDays(from, 60)) {
    return { from: null, to: null, guests, nights: 0 }
  }
  return { from, to, guests, nights: Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) }
}

export interface Picked { item: number; qty: number }

export function readExtras(q: Query): Picked[] {
  const known = new Set(allExtras().map(e => e.item))
  return (one(q.extras) ?? '').split(',').flatMap(p => {
    const [i, n] = p.split(':').map(Number)
    return known.has(i) && Number.isInteger(n) && n >= 1 && n <= 12 ? [{ item: i, qty: n }] : []
  })
}

export interface Animals { pets: number; horses: number }

export function readAnimals(q: Query, slug: string): Animals {
  const max = animalLimits(slug)
  return { pets: Math.min(readInt(q.pets) ?? 0, max.pets), horses: Math.min(readInt(q.horses) ?? 0, max.horses) }
}

export function readInt(v: string | string[] | undefined): number | null {
  const n = Number(one(v))
  return Number.isInteger(n) && n > 0 ? n : null
}

export function tripQuery(t: Trip, more: Record<string, string | number | null | undefined> = {}): string {
  const p = new URLSearchParams()
  if (t.from && t.to) { p.set('from', t.from); p.set('to', t.to) }
  p.set('guests', String(t.guests))
  for (const [k, v] of Object.entries(more)) if (v) p.set(k, String(v))
  return p.toString()
}

/** All amounts in dollars, rounded to the cent. */
export function priceStay(o: { slug: string; nightly: number; nights: number; guests: number; pets?: number; horses?: number; extras?: { price: number; qty: number }[]
  /** A member's rate and free nights. Both change only the price of the nights. */
  percent?: number; freeNights?: number }) {
  const c = (n: number) => Math.round(n * 100) / 100
  const stay = c(o.nightly * o.nights)
  const extraGuests = Math.max(0, o.guests - INCLUDED_GUESTS)
  const guestFee = c(extraGuests * extraGuestFee(o.slug) * o.nights)
  const petFee = c((o.pets ?? 0) * ANIMAL_FEE * o.nights)
  const horseFee = c((o.horses ?? 0) * ANIMAL_FEE * o.nights)
  const extras = c((o.extras ?? []).reduce((s, e) => s + e.price * e.qty, 0))
  const nightsOff = c(o.nightly * Math.min(o.freeNights ?? 0, o.nights))
  const memberOff = c((stay - nightsOff) * (o.percent ?? 0) / 100)
  const subtotal = c(stay - nightsOff - memberOff + guestFee + petFee + horseFee + extras)
  const gst = c(subtotal * GST)
  return { stay, nightsOff, memberOff, extraGuests, guestFee, petFee, horseFee, extras, subtotal, gst, total: c(subtotal + gst) }
}

export const money = (n: number) => (Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`)

export function shortDate(iso: string): string {
  return new Date(iso + 'T00:00:00Z').toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })
}
