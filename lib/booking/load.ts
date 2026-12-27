import 'server-only'
import { allExtras, findCategory } from './catalog'
import { getLive } from './checkfront'
import { opensLater } from '@/lib/members/offer'
import { readAnimals, readExtras, readInt, readTrip, type Query } from './trip'

/**
 * Re-checks a guest's choices against live data. The extras and review pages
 * both use it, so an old or edited link can never show a stay that is gone.
 */
export async function loadChoice(slug: string, q: Query, staff = false) {
  const cat = findCategory(slug)
  if (!cat) return null
  const trip = readTrip(q)
  const site = readInt(q.site)
  const option = cat.options.find(o => o.item === readInt(q.item)) ?? cat.options[0]
  const base = { cat, trip, option, animals: readAnimals(q, slug), site: site && cat.sites.includes(site) ? site : null }
  if (!trip.from || !trip.to) return { ...base, problem: 'dates' as const }

  const opens = staff ? null : await opensLater(trip.from)
  if (opens) return { ...base, problem: 'not-open' as const, opens }
  const live = await getLive(trip.from, trip.to)
  if (!live) return { ...base, problem: 'offline' as const }
  const stay = live.item(option.item)
  const siteLive = base.site ? live.site(base.site) : null
  if (!stay || stay.status !== 'open' || trip.guests > cat.maxGuests || (base.site && siteLive?.status !== 'open')) {
    return { ...base, problem: 'gone' as const }
  }
  const extras = readExtras(q).flatMap(p => {
    const info = allExtras().find(e => e.item === p.item)!
    const l = live.item(p.item)
    return l?.status === 'open' ? [{ ...info, qty: Math.min(p.qty, l.left ?? p.qty), price: l.each }] : []
  })
  return { ...base, problem: null, from: trip.from, to: trip.to, live, nightly: siteLive?.nightly ?? stay.nightly, extras }
}
