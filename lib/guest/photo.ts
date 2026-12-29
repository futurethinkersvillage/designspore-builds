import type { SiteMapData } from '@/lib/booking/types'

/** Where a point on earth is on the photo. The photo is cut from normal web map tiles. */
export function toPhoto(geo: SiteMapData['geo'], lat: number, lon: number): [number, number] {
  const n = 2 ** geo.zoom * 256
  const s = Math.sin(lat * Math.PI / 180)
  return [(lon + 180) / 360 * n - geo.tile_origin[0] * 256, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n - geo.tile_origin[1] * 256]
}
