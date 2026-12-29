import { usesOwn } from '@/lib/booking/checkfront'
import { writeCalendar } from '@/lib/calendar'

export const dynamic = 'force-dynamic'

/** The address that other booking sites read. While Checkfront is in charge we do not know all stays, so there is no answer. */
export async function GET(_: Request, { params }: { params: { token: string } }) {
  const text = /^[\w-]{20,60}(\.ics)?$/.test(params.token) && (await usesOwn()) ? await writeCalendar(params.token.replace(/\.ics$/, '')) : null
  if (!text) return new Response('Not found', { status: 404 })
  return new Response(text, { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'no-store' } })
}
