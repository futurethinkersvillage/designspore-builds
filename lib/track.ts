import 'server-only'
import { randomUUID } from 'crypto'
import { isDbConfigured, query } from '@/lib/db'

/**
 * Visitor statistics on our own server. No outside company sees them.
 * We store no IP address, no text that a guest typed, and no secret part of an
 * address. A browser that asks not to be tracked is counted, but gets no number.
 */
export const VISITOR = 'wgr_v'
export const VISIT = 'wgr_s'
const KEEP_MONTHS = 14

export interface Ids { visitor: string | null; visit: string | null }
export interface Event { type: string; path?: string; referrer?: string; props?: Record<string, unknown>; guestId?: string | null; agent?: string }

const isId = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f-]{27}$/.test(v)
const QUERY_OK = ['from', 'to', 'guests', 'site', 'type', 'length', 'utm_source', 'utm_medium', 'utm_campaign']
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|monitor|curl|wget|python|axios|node-fetch/i
export const isBot = (agent: string) => !agent || BOT.test(agent)
export const deviceOf = (agent: string) => (/iPad|Tablet|Android(?!.*Mobile)/i.test(agent) ? 'tablet' : /Mobi|iPhone|Android/i.test(agent) ? 'phone' : 'computer')

/** "/booking/<secret>" becomes "/booking/*", and only harmless parts of the query stay. */
export function cleanPath(raw: string): string {
  let u: URL
  try { u = new URL(raw, 'http://x') } catch { return '/' }
  const path = u.pathname.replace(/^\/(booking|member\/enter|admin)\/.+/, '/$1/*').slice(0, 200)
  const keep = new URLSearchParams(QUERY_OK.flatMap(k => { const v = u.searchParams.get(k); return v && /^[\w .-]{1,60}$/.test(v) ? [[k, v]] : [] }))
  return keep.size ? `${path}?${keep}` : path
}

/** Where a visit came from, in words that staff understand. */
export function sourceOf(path: string, referrer: string, ownHost: string): string {
  const utm = new URL(path, 'http://x').searchParams.get('utm_source')
  if (utm) return utm.toLowerCase()
  let host = ''
  try { host = new URL(referrer).hostname.replace(/^www\./, '') } catch { return 'direct' }
  if (!host || host === ownHost) return 'direct'
  if (/(^|\.)(google|bing|duckduckgo|yahoo|ecosia|brave)\./.test(`.${host}`)) return `search: ${host.split('.').at(-2)}`
  if (/facebook|instagram|tiktok|pinterest|reddit|youtube|(^|\.)t\.co$|(^|\.)x\.com$/.test(host)) return `social: ${host.split('.').at(-2)}`
  if (/chatgpt|openai|claude|perplexity|gemini|copilot/.test(host)) return `AI: ${host}`
  return host
}

export async function record(ids: Ids, e: Event, ownHost = ''): Promise<void> {
  if (!isDbConfigured()) return
  const agent = (e.agent ?? '').slice(0, 300)
  const path = e.path ? cleanPath(e.path) : null
  let referrer: string | null = null
  try { referrer = e.referrer ? new URL(e.referrer).origin : null } catch { /* not an address */ }
  await query(`INSERT INTO events (anonymous_id, session_id, guest_id, type, path, referrer, source, device, properties, user_agent) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [ids.visitor, ids.visit, e.guestId ?? null, e.type, path, referrer, e.type === 'view' ? sourceOf(path ?? '/', e.referrer ?? '', ownHost) : null, agent ? deviceOf(agent) : null, JSON.stringify(e.props ?? {}), agent || null])
}

/** For things that happen on the server, such as a payment. A fault here never stops the guest. */
export async function note(type: string, props: Record<string, unknown> = {}, guestId?: string | null): Promise<void> {
  let ids: Ids = { visitor: null, visit: null }, agent = ''
  try {
    const { cookies, headers } = await import('next/headers')
    const [v, s] = [cookies().get(VISITOR)?.value, cookies().get(VISIT)?.value]
    ids = { visitor: isId(v) ? v : null, visit: isId(s) ? s : null }; agent = headers().get('user-agent') ?? ''
  } catch { /* not in a request, for example the Stripe webhook */ }
  await record(ids, { type, props, guestId, agent }).catch(err => console.error('[track]', err instanceof Error ? err.message : err))
}

export const readIds = (v?: string, s?: string): { visitor: string; visit: string; fresh: boolean } => ({ visitor: isId(v) ? v : randomUUID(), visit: isId(s) ? s : randomUUID(), fresh: !isId(s) })
export const forgetOld = () => query(`DELETE FROM events WHERE occurred_at < now() - make_interval(months => $1)`, [KEEP_MONTHS])
