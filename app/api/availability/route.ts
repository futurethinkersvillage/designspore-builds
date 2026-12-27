import { NextResponse } from 'next/server'
import { CATEGORIES, findCategory } from '@/lib/booking/catalog'
import { getLive, usesOwn } from '@/lib/booking/checkfront'
import { readTrip } from '@/lib/booking/trip'

export const dynamic = 'force-dynamic'

/** GET /api/availability?from=2027-07-09&to=2027-07-12[&category=creekside-rv] */
export async function GET(request: Request) {
  const q = Object.fromEntries(new URL(request.url).searchParams)
  const trip = readTrip(q)
  if (!trip.from || !trip.to) {
    return NextResponse.json({ error: 'from and to must be future dates (YYYY-MM-DD), 60 nights at most' }, { status: 400 })
  }
  const one = q.category ? findCategory(q.category) : null
  if (q.category && !one) return NextResponse.json({ error: 'unknown category' }, { status: 404 })

  const live = await getLive(trip.from, trip.to)
  if (!live) return NextResponse.json({ error: 'the reservation system did not answer' }, { status: 503 })
  return NextResponse.json({
    source: (await usesOwn()) ? 'own' : 'checkfront', from: trip.from, to: trip.to,
    categories: (one ? [one] : CATEGORIES).map(c => ({
      slug: c.slug, name: c.name,
      options: c.options.map(o => ({ name: o.name, ...live.item(o.item) })),
      sites: c.sites.map(n => ({ number: n, free: live.site(n)?.status === 'open' })),
    })),
  })
}
