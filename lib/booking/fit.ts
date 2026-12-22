import type { Equipment, SiteRow, SiteState } from './types'

const BODY_FT = 8.5
const SLIDE_FT: Record<Equipment['slideOuts'], number> = { none: 0, driver: 3, passenger: 3, both: 6 }

/** Sites the resort lists as "suitable for a small RV (under 25 ft)". */
const SMALL_ONLY = new Set([1, 2, 121, 128])

/** The resort's own limit wins over a length read off the aerial photo. */
export function siteLength(n: number, mapped: number | null): number | null {
  if (SMALL_ONLY.has(n)) return 25
  return mapped == null ? null : Math.floor(mapped)
}

export function fits(site: SiteRow, eq: Equipment): { ok: boolean; reason?: string } {
  if (eq.lengthFt && site.maxLengthFt && eq.lengthFt > site.maxLengthFt) {
    return { ok: false, reason: `Up to ${site.maxLengthFt} ft` }
  }
  if (eq.slideOuts !== 'none' && site.widthFt && BODY_FT + SLIDE_FT[eq.slideOuts] > site.widthFt) {
    return { ok: false, reason: 'Too narrow for slide-outs' }
  }
  return { ok: true }
}

export function siteState(site: SiteRow, eq: Equipment, selected: number | null): SiteState {
  if (!site.free) return 'taken'
  if (!fits(site, eq).ok) return 'no-fit'
  return selected === site.number ? 'selected' : 'available'
}

/** Sites the guest can book come first. Nothing is hidden. */
export function sortForDisplay(sites: SiteRow[], eq: Equipment): SiteRow[] {
  const rank = { available: 0, selected: 0, 'no-fit': 1, taken: 2 }
  return [...sites].sort((a, b) => rank[siteState(a, eq, null)] - rank[siteState(b, eq, null)] || a.number - b.number)
}
