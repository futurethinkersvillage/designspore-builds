'use client'

import Image from 'next/image'
import { useEffect, useState } from 'react'

/**
 * A still photo first. The video loads on top only on larger screens, when the
 * visitor has not asked for less motion or less data.
 */
export default function HeroVideo() {
  const [play, setPlay] = useState(false)
  useEffect(() => {
    const saveData = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData
    setPlay(!saveData && window.matchMedia('(min-width: 768px) and (prefers-reduced-motion: no-preference)').matches)
  }, [])
  return (
    <div className="absolute inset-0">
      <Image src="/video/hero-poster.jpg" alt="The resort from the air: red cabins, the creek and the forest" fill priority sizes="100vw" className="object-cover" />
      {play && (
        <video className="absolute inset-0 w-full h-full object-cover" src="/video/hero.mp4" poster="/video/hero-poster.jpg"
          autoPlay muted loop playsInline aria-hidden="true" tabIndex={-1} />
      )}
    </div>
  )
}
