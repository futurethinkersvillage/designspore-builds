import 'server-only'
import { eachNight } from '@/lib/engine/pricing'
import { addDays, resortToday } from '@/lib/booking/season'
import { readInt, type Query } from '@/lib/booking/trip'
import { setting } from '@/lib/settings'
import { currentGuest } from './auth'
import { TIERS, isLongWeekendNight, membershipOn, perksOf } from './membership'
import { balanceIn, balances } from './wallet'

/** What a signed-in guest can use on one stay. */
export interface Offer {
  guestId: string; membershipId: string | null; label: string | null; percent: number
  /** Free nights that fit this stay. */
  nights: number
  /** Why a guest with free nights cannot use them here. */
  noNights: 'long-weekend' | 'other-stay' | null
  credits: number
}
/** What the guest chose to use. Part of a Choice. */
export interface Member { guestId: string; membershipId: string | null; percent: number; freeNights: number; credits: number }

export async function offerFor(guestId: string, slug: string, from: string, to: string): Promise<Offer> {
  const [m, wallet] = await Promise.all([membershipOn(guestId, from), balances(guestId)])
  const perks = m ? await perksOf(m.tier) : []
  const here = (p: { slug: string | null }) => p.slug === null || p.slug === slug
  const nights = eachNight(from, to)
  const left = balanceIn(wallet, 'entitlement_nights', Number(from.slice(0, 4)))
  const allowed = perks.some(p => p.kind === 'entitlement' && p.bucket === 'entitlement_nights' && here(p))
  const blocked = !perks.some(p => p.kind === 'long_weekend_priority') && nights.some(isLongWeekendNight)
  return {
    guestId, membershipId: m?.id ?? null, label: m ? TIERS[m.tier] : null,
    percent: Math.max(0, ...perks.filter(p => p.kind === 'rate_discount' && here(p)).map(p => p.percent)),
    nights: allowed && !blocked ? Math.min(left, nights.length) : 0,
    noNights: left <= 0 ? null : !allowed ? 'other-stay' : blocked ? 'long-weekend' : null,
    credits: Math.max(0, balanceIn(wallet, 'credits_general')),
  }
}

/** The guest's choices from the address of the page, cut to what they really have. */
export function takeOffer(o: Offer, q: Query): Member {
  return {
    guestId: o.guestId, membershipId: o.membershipId, percent: o.percent,
    freeNights: Math.min(readInt(q.free) ?? 0, o.nights), credits: readInt(q.credits) ? o.credits : 0,
  }
}

/** The day this season opens for this visitor, while that day is still to come. Members can book earlier. */
export async function opensLater(from: string, today = resortToday()): Promise<string | null> {
  const day = (await setting('opens'))[from.slice(0, 4)]
  if (!day || day <= today) return null
  const guest = await currentGuest()
  const m = guest && (await membershipOn(guest.id, from))
  const early = m ? Math.max(0, ...(await perksOf(m.tier)).filter(p => p.kind === 'booking_window').map(p => p.daysEarly)) : 0
  const mine = addDays(day, -early)
  return mine <= today ? null : mine
}
