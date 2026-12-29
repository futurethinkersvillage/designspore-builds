'use client'

import { useEffect, useState } from 'react'

/** Saves this page on the phone, and says so when it is done. */
export default function Offline() {
  const [state, setState] = useState<'saving' | 'saved' | 'off' | null>(null)
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    if (!navigator.onLine) { setState('off'); return }
    let live = true
    const heard = (e: MessageEvent) => { if (live && 'saved' in (e.data ?? {})) setState(e.data.saved ? 'saved' : null) }
    navigator.serviceWorker.addEventListener('message', heard)
    setState('saving')
    ;(async () => {
      await navigator.serviceWorker.register('/sw.js')
      const { active } = await navigator.serviceWorker.ready
      // The map loads after the page, so wait for its files.
      await new Promise(r => setTimeout(r, 2500))
      const used = performance.getEntriesByType('resource').map(r => r.name)
      const linked = [...document.querySelectorAll<HTMLLinkElement>('link[rel=stylesheet],link[rel=preload]')].map(l => l.href)
      active?.postMessage({ do: 'save', urls: [...new Set([location.pathname, '/guide', '/booking/map/campground.webp', ...used, ...linked])] })
    })().catch(() => live && setState(null))
    return () => { live = false; navigator.serviceWorker.removeEventListener('message', heard) }
  }, [])
  if (!state) return null
  return (
    <p role="status" className="font-body text-sm text-parchment/80">
      {state === 'saving' ? 'Saving this page on your phone…' : state === 'saved' ? 'Saved. This page now works without signal.' : 'You have no signal. This is the page you saved.'}
    </p>
  )
}
