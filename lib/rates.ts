/**
 * Published nightly prices, by booking category or option.
 * `npm run verify` compares every one with the live reservation system.
 */
export const NIGHTLY = {
  'creekside-rv': 65, 'full-service-rv': 65, 'small-rv': 60, 'rv-camping': 50,
  'glamping-dome': 149, 'sleeping-cabins': 70, trailer: 160, 'horse-corrals': 55,
  tent: 40, 'covered-tent': 45, 'powered-tent': 60,
} as const

/** Checkfront product id for each price above. */
export const PRICE_ITEMS: Record<keyof typeof NIGHTLY, number> = {
  'creekside-rv': 1, 'full-service-rv': 2, 'small-rv': 140, 'rv-camping': 13,
  'glamping-dome': 132, 'sleeping-cabins': 12, trailer: 127, 'horse-corrals': 54,
  tent: 60, 'covered-tent': 3, 'powered-tent': 131,
}
