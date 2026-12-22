/** A small per-process limiter: `max` calls per 10 minutes for one address. */
const WINDOW_MS = 10 * 60_000

export function limiter(max: number) {
  const hits = new Map<string, number[]>()
  return (request: { headers: { get(name: string): string | null } }): boolean => {
    const ip = request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || 'unknown'
    const now = Date.now()
    if (hits.size > 5000) hits.clear()
    const recent = (hits.get(ip) ?? []).filter(t => now - t < WINDOW_MS)
    recent.push(now)
    hits.set(ip, recent)
    return recent.length > max
  }
}
