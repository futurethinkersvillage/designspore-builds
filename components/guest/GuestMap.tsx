'use client'

import { useEffect, useRef, useState } from 'react'
import type { CircleMarker, Map as LeafletMap } from 'leaflet'
import type { SiteMapData } from '@/lib/booking/types'
import { toPhoto } from '@/lib/guest/photo'

/** The guest's own site on the aerial photo. GPS works without phone signal, so the guest can see where they are. */
export default function GuestMap({ data, mine }: { data: SiteMapData; mine: number[] }) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<LeafletMap | null>(null)
  const dot = useRef<CircleMarker | null>(null)
  const watch = useRef<number | null>(null)
  const [say, setSay] = useState<string | null>(null)
  const { width: W, height: H, full } = data.image

  useEffect(() => {
    let gone = false
    ;(async () => {
      const L = (await import('leaflet')).default
      if (gone || !el.current) return
      const at = ([x, y]: [number, number]) => [H - y, x] as [number, number]
      const m = L.map(el.current, { crs: L.CRS.Simple, minZoom: -3, maxZoom: 1, zoomSnap: 0.25, attributionControl: false, scrollWheelZoom: false, dragging: !L.Browser.mobile, touchZoom: true })
      map.current = m
      L.imageOverlay(full, [[0, 0], [H, W]], { alt: 'Aerial photo of the campground' }).addTo(m)
      const home: [number, number][] = []
      for (const s of data.sites) {
        const own = mine.includes(s.site_number)
        const ring = s.polygon.map(at)
        if (own) home.push(...ring)
        L.polygon(ring, own ? { color: '#FFFFFF', fillColor: '#C4703A', weight: 3, fillOpacity: 0.95 } : { color: '#F0EBD8', fillColor: '#1C1A14', weight: 1, fillOpacity: 0.45 })
          .addTo(m).bindTooltip(String(s.site_number), { permanent: true, direction: 'center', className: 'site-number' })
      }
      // Fill the frame with the photo, and put the sites in the middle.
      const all = L.latLngBounds(data.sites.flatMap(q => q.polygon.map(at)))
      m.setView(all.getCenter(), Math.max(m.getBoundsZoom(all), m.getBoundsZoom(L.latLngBounds([[0, 0], [H, W]]), true)))
      if (home.length) m.fitBounds(L.latLngBounds(home).pad(mine.length > 1 ? 1 : 4))
      m.setMaxBounds([[-200, -200], [H + 200, W + 200]])
    })()
    return () => { gone = true; if (watch.current !== null) navigator.geolocation.clearWatch(watch.current); map.current?.remove(); map.current = null }
    // The stay does not change while the page is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const find = () => {
    if (!('geolocation' in navigator)) return setSay('This phone cannot show your position.')
    setSay('Looking for you…')
    if (watch.current !== null) navigator.geolocation.clearWatch(watch.current)
    watch.current = navigator.geolocation.watchPosition(async p => {
      const [x, y] = toPhoto(data.geo, p.coords.latitude, p.coords.longitude)
      if (x < -200 || y < -200 || x > W + 200 || y > H + 200) return setSay('You are not at the campground yet.')
      const L = (await import('leaflet')).default
      if (!map.current) return
      const first = !dot.current
      if (first) dot.current = L.circleMarker([H - y, x], { radius: 9, color: '#FFFFFF', weight: 3, fillColor: '#2F7FE0', fillOpacity: 1 }).addTo(map.current)
      else dot.current!.setLatLng([H - y, x])
      if (first) map.current.panTo([H - y, x])
      setSay(`The blue dot is you, to about ${Math.round(p.coords.accuracy)} m.`)
    }, () => setSay('We cannot see your position. Allow location for this page.'), { enableHighAccuracy: true, maximumAge: 5000, timeout: 30_000 })
  }

  return (
    <div>
      <div ref={el} className={`${mine.length ? 'h-[380px] md:h-[460px]' : 'h-[420px] md:h-[720px]'} w-full rounded-lg overflow-hidden bg-bark isolate`} role="group" aria-label={mine.length ? `Map with site ${mine.join(', ')} marked` : 'Map of the campground'} />
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-3">
        <button type="button" onClick={find} className="btn-outline-parchment min-h-[44px]">Show where I am</button>
        <p role="status" className="font-body text-sm text-parchment/85">{say}</p>
      </div>
    </div>
  )
}
