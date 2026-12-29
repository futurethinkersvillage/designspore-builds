import 'server-only'
import { query } from '@/lib/db'

const DAY = `(occurred_at AT TIME ZONE 'America/Vancouver')::date`
/** The old reservation page. While payments are off, that is where a guest goes to pay. */
const OUT = `(type = 'out' AND properties->>'to' LIKE '%checkfront.com')`
export interface Report {
  visits: number; people: number; calls: number; mails: number; quiet: number
  days: { day: string; n: number }[]; steps: { name: string; n: number }[]
  sources: { name: string; n: number; booked: number }[]; pages: { path: string; n: number; seconds: number | null; scroll: number | null }[]
  devices: { name: string; n: number }[]; full: { from: string; to: string; n: number }[]; dates: { month: string; n: number; full: number }[]
}

export async function report(days: number, today: string): Promise<Report> {
  const p = [today, days]
  const W = `${DAY} > $1::date - $2::int AND ${DAY} <= $1::date`
  const [[t], perDay, [s], sources, pages, devices, full, dates] = await Promise.all([
    query<Record<string, number>>(`SELECT COUNT(DISTINCT session_id)::int AS visits, COUNT(DISTINCT anonymous_id)::int AS people, COUNT(*) FILTER (WHERE type = 'call')::int AS calls, COUNT(*) FILTER (WHERE type = 'mail')::int AS mails, COUNT(*) FILTER (WHERE type = 'view' AND session_id IS NULL)::int AS quiet FROM events WHERE ${W}`, p),
    query<{ day: string; n: number }>(`SELECT d::date::text AS day, (SELECT COUNT(DISTINCT session_id)::int FROM events WHERE ${DAY} = d::date) AS n FROM generate_series($1::date - $2::int + 1, $1::date, interval '1 day') d ORDER BY 1`, p),
    query<Record<string, number>>(`SELECT COUNT(DISTINCT session_id)::int AS a, COUNT(DISTINCT session_id) FILTER (WHERE type = 'search')::int AS b, COUNT(DISTINCT session_id) FILTER (WHERE type = 'view' AND path LIKE '/book/%')::int AS c,
        COUNT(DISTINCT session_id) FILTER (WHERE type = 'view' AND path LIKE '/book/%/review%')::int AS d, COUNT(DISTINCT session_id) FILTER (WHERE type = 'checkout' OR ${OUT})::int AS e, COUNT(DISTINCT properties->>'reservation') FILTER (WHERE type = 'paid')::int AS f FROM events WHERE ${W}`, p),
    query<Report['sources'][number]>(`WITH v AS (SELECT DISTINCT ON (session_id) session_id, source FROM events WHERE type = 'view' AND session_id IS NOT NULL AND ${W} ORDER BY session_id, occurred_at)
      SELECT source AS name, COUNT(*)::int AS n, COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM events e WHERE e.session_id = v.session_id AND (e.type = 'checkout' OR ${OUT.replace(/type|properties/g, m => `e.${m}`)})))::int AS booked FROM v GROUP BY 1 ORDER BY 2 DESC LIMIT 12`, p),
    query<Report['pages'][number]>(`SELECT split_part(path, '?', 1) AS path, COUNT(*) FILTER (WHERE type = 'view')::int AS n, round(percentile_cont(0.5) WITHIN GROUP (ORDER BY (properties->>'seconds')::int) FILTER (WHERE type = 'leave'))::int AS seconds,
        round(AVG((properties->>'scroll')::int) FILTER (WHERE type = 'leave'))::int AS scroll FROM events WHERE type IN ('view','leave') AND ${W} GROUP BY 1 HAVING COUNT(*) FILTER (WHERE type = 'view') > 0 ORDER BY 2 DESC LIMIT 15`, p),
    query<Report['devices'][number]>(`SELECT device AS name, COUNT(DISTINCT session_id)::int AS n FROM events WHERE session_id IS NOT NULL AND device IS NOT NULL AND ${W} GROUP BY 1 ORDER BY 2 DESC`, p),
    query<Report['full'][number]>(`SELECT substring(path FROM 'from=([0-9-]{10})') AS "from", substring(path FROM '[?&]to=([0-9-]{10})') AS "to", COUNT(DISTINCT COALESCE(session_id::text, id::text))::int AS n FROM events
      WHERE type = 'search' AND (properties->>'free')::int = 0 AND path ~ 'from=[0-9-]{10}.*to=[0-9-]{10}' AND ${W} GROUP BY 1, 2 ORDER BY 3 DESC, 1 LIMIT 10`, p),
    query<Report['dates'][number]>(`SELECT substring(path FROM 'from=([0-9]{4}-[0-9]{2})') AS month, COUNT(*)::int AS n, COUNT(*) FILTER (WHERE (properties->>'free')::int = 0)::int AS full FROM events WHERE type = 'search' AND path ~ 'from=[0-9]{4}-[0-9]{2}' AND ${W} GROUP BY 1 ORDER BY 1`, p),
  ])
  return {
    visits: t.visits, people: t.people, calls: t.calls, mails: t.mails, quiet: t.quiet, days: perDay, sources, pages, devices, full, dates,
    steps: [['Came to the website', s.a], ['Looked for dates', s.b], ['Opened a kind of stay', s.c], ['Saw the full price', s.d], ['Went to pay', s.e], ['Paid here', s.f]].map(([name, n]) => ({ name: name as string, n: n as number })),
  }
}
