import { cookies } from 'next/headers'
import { limiter } from '@/lib/ratelimit'
import { VISIT, VISITOR, isBot, readIds, record } from '@/lib/track'

export const dynamic = 'force-dynamic'
const tooMany = limiter(400)
const TYPES = new Set(['view', 'leave', 'call', 'mail', 'out', 'search'])
const num = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : undefined)

/** One line from the visitor's browser. The answer is always empty. */
export async function POST(request: Request) {
  const done = new Response(null, { status: 204 })
  const agent = request.headers.get('user-agent') ?? ''
  const jar = cookies()
  // Bots, and our own staff, are not visitors.
  if (isBot(agent) || jar.get('wgr_staff') || tooMany(request)) return done
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? ''
  const origin = request.headers.get('origin')
  if (origin && origin.replace(/^https?:\/\//, '') !== host) return done
  const body = await request.text().catch(() => '')
  if (body.length > 2000) return done
  let b: Record<string, unknown>
  try { b = JSON.parse(body) } catch { return done }
  if (!b || typeof b.t !== 'string' || !TYPES.has(b.t) || typeof b.p !== 'string') return done

  const quiet = request.headers.get('sec-gpc') === '1' || request.headers.get('dnt') === '1'
  const ids = readIds(jar.get(VISITOR)?.value, jar.get(VISIT)?.value)
  const props = Object.fromEntries(Object.entries({ seconds: num(b.s, 7200), scroll: num(b.d, 100), free: num(b.free, 500), nights: num(b.nights, 60), to: typeof b.to === 'string' ? b.to.replace(/[^\w.-]/g, '').slice(0, 80) || undefined : undefined, first: b.t === 'view' && ids.fresh ? true : undefined }).filter(([, v]) => v !== undefined))
  try {
    await record(quiet ? { visitor: null, visit: null } : ids, { type: b.t, path: b.p, referrer: typeof b.r === 'string' ? b.r : '', props, agent }, host.split(':')[0])
  } catch (err) { console.error('[track]', err instanceof Error ? err.message : err); return done }
  if (!quiet) {
    const base = { httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production' && !host.startsWith('localhost'), path: '/' }
    jar.set(VISITOR, ids.visitor, { ...base, maxAge: 365 * 86_400 })
    jar.set(VISIT, ids.visit, { ...base, maxAge: 30 * 60 })
  }
  return done
}
