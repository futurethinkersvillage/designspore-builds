'use client'

import { useEffect, useRef, useState } from 'react'
import type { Map as LeafletMap, Polygon } from 'leaflet'
import { fits, siteState } from '@/lib/booking/fit'
import type { Equipment, SiteMapData, SiteRow, SiteState } from '@/lib/booking/types'

const LOOK: Record<SiteState, { color: string; fillColor: string; weight: number; fillOpacity: number; dashArray?: string }> = {
  available: { color: '#7CF0A6', fillColor: '#057C34', weight: 2, fillOpacity: 0.65 },
  selected: { color: '#FFFFFF', fillColor: '#C4703A', weight: 3, fillOpacity: 0.95 },
  'no-fit': { color: '#F2B48C', fillColor: '#4A2E1C', weight: 1.5, fillOpacity: 0.6, dashArray: '4 4' },
  taken: { color: '#B5AC9C', fillColor: '#1C1A14', weight: 1, fillOpacity: 0.7 },
}

interface Props {
  data: SiteMapData
  sites: SiteRow[]
  equipment: Equipment
  selected: number | null
  onSelect: (n: number) => void
}

/** Aerial photo with the numbered sites drawn on it. The list view is the full alternative. */
export default function SiteMap({ data, sites, equipment, selected, onSelect }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const polys = useRef(new Map<number, Polygon>())
  const pick = useRef<(n: number) => void>(onSelect)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let map: LeafletMap | null = null
    let gone = false
    const layers = polys.current
    ;(async () => {
      const L = (await import('leaflet')).default
      if (gone || !el.current) return
      const { width: W, height: H, full } = data.image
      const at = ([x, y]: [number, number]) => [H - y, x] as [number, number]
      map = L.map(el.current, {
        crs: L.CRS.Simple, minZoom: -3, maxZoom: 1, zoomSnap: 0.25, attributionControl: false,
        // The page must keep scrolling when the pointer or a thumb crosses the map.
        scrollWheelZoom: false, dragging: !L.Browser.mobile, touchZoom: true,
      })
      L.imageOverlay(full, [[0, 0], [H, W]], { alt: 'Aerial photo of the campground' }).addTo(map)

      const mine = data.sites.filter(s => sites.some(r => r.number === s.site_number))
      const corners: [number, number][] = []
      for (const s of mine) {
        const ring = s.polygon.map(at)
        corners.push(...ring)
        const poly = L.polygon(ring).addTo(map).on('click', () => pick.current(s.site_number))
        layers.set(s.site_number, poly)
        poly.bindTooltip(String(s.site_number), { permanent: true, direction: 'center', className: 'site-number' })
      }
      map.fitBounds(L.latLngBounds(corners), { padding: [28, 28] })
      map.setMaxBounds([[-200, -200], [H + 200, W + 200]])
      setReady(true)
    })()
    return () => {
      gone = true
      setReady(false)
      map?.remove()
      layers.clear()
    }
    // The set of sites is fixed for one category; state changes restyle below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data])

  useEffect(() => {
    pick.current = n => {
      const s = sites.find(x => x.number === n)
      if (s && s.free && fits(s, equipment).ok) onSelect(n)
    }
    if (!ready) return
    for (const s of sites) polys.current.get(s.number)?.setStyle(LOOK[siteState(s, equipment, selected)])
  }, [ready, sites, equipment, selected, onSelect])

  return <div ref={el} className="h-full w-full" role="group" aria-label="Site map. The list view has the same sites." />
}
