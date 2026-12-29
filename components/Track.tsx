'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import { useEffect } from 'react'

type Line = Record<string, string | number | undefined>
const send = (line: Line) => {
  try {
    const p = line.p ?? location.pathname + location.search
    navigator.sendBeacon('/api/t', JSON.stringify({ ...line, p }))
  } catch { /* statistics never break a page */ }
}

/** Counts pages, time and scroll, and presses on phone, mail and outside links. */
export default function Track() {
  const path = usePathname()
  const query = useSearchParams().toString()

  useEffect(() => {
    if (path.startsWith('/admin')) return
    const p = path + (query ? `?${query}` : '')
    // Only the first page of a visit has an outside referrer.
    send({ t: 'view', p, r: document.referrer })
    let seen = 0, since = document.visibilityState === 'visible' ? performance.now() : 0, deep = 0, sent = false
    const scroll = () => { deep = Math.max(deep, (scrollY + innerHeight) / Math.max(1, document.documentElement.scrollHeight) * 100) }
    const pause = () => { if (since) { seen += performance.now() - since; since = 0 } }
    const leave = () => { pause(); if (!sent && seen > 1000) { sent = true; scroll(); send({ t: 'leave', p, s: seen / 1000, d: deep }) } }
    const visible = () => { if (document.visibilityState === 'visible') since = performance.now(); else pause() }
    addEventListener('scroll', scroll, { passive: true }); addEventListener('pagehide', leave); document.addEventListener('visibilitychange', visible)
    return () => { leave(); removeEventListener('scroll', scroll); removeEventListener('pagehide', leave); document.removeEventListener('visibilitychange', visible) }
  }, [path, query])

  useEffect(() => {
    const click = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!a) return
      if (a.protocol === 'tel:') send({ t: 'call' })
      else if (a.protocol === 'mailto:') send({ t: 'mail' })
      else if (a.host && a.host !== location.host) send({ t: 'out', to: a.host })
    }
    document.addEventListener('click', click, true)
    return () => document.removeEventListener('click', click, true)
  }, [])
  return null
}

/** One search, and how many kinds of stay were free. Zero means: a guest wanted to come, and could not. */
export function TrackSearch({ free, nights }: { free: number; nights: number }) {
  const query = useSearchParams().toString()
  useEffect(() => { send({ t: 'search', free, nights }) }, [query, free, nights])
  return null
}
