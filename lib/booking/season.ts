/** The published guest season: May 1 to October 31. */
const OPEN = '05-01'
const CLOSE = '10-31' // the last day that a guest can leave

/** Today at the resort. `toISOString()` alone rolls over at 5 pm Pacific. */
export function resortToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Vancouver' }).format(new Date())
}

export function isIsoDate(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
  const d = new Date(v + 'T00:00:00Z')
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v
}

export function addDays(iso: string, n: number): string {
  const d = new Date(iso + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export function inSeason(iso: string): boolean {
  const md = iso.slice(5)
  return md >= OPEN && md < CLOSE
}

/** True when every night from arrival to departure is in one season. */
export function stayInSeason(from: string, to: string): boolean {
  return inSeason(from) && to <= `${from.slice(0, 4)}-${CLOSE}`
}

/** First night a guest can stay. Same-day arrivals are fine in season. */
export function firstBookableNight(today: string): string {
  if (inSeason(today)) return today
  const year = Number(today.slice(0, 4)) + (today.slice(5) >= CLOSE ? 1 : 0)
  return `${year}-${OPEN}`
}

export function longDate(iso: string): string {
  return new Date(iso + 'T00:00:00Z').toLocaleDateString('en-CA', {
    month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  })
}

/** The year of the season that is open now, or that comes next. */
export const nextSeason = (today = resortToday()) => Number(firstBookableNight(today).slice(0, 4))
