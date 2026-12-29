'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { PHONE, PHONE_HREF } from '@/lib/contact'

const links = [
  { href: '/stay', label: 'Stay' },
  { href: '/play', label: 'Play' },
  { href: '/explore', label: 'Explore' },
  { href: '/rates', label: 'Rates' },
  { href: '/venue', label: 'Weddings' },
  { href: '/seasonal-village', label: 'Village' },
  { href: '/gallery', label: 'Gallery' },
  { href: '/contact', label: 'Contact' },
]

export default function Nav() {
  const pathname = usePathname()
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => setOpen(false), [pathname])

  // While the menu is open the page behind it must not scroll, and Escape closes it.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (pathname === '/intelligence-report') return null
  const solid = scrolled || open || /^\/(book|member|guide|arrive)/.test(pathname)

  // The staff pages have their own bar.
  if (pathname.startsWith('/admin')) return null

  return (
    <>
      <header className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${solid ? 'bg-navy' : 'bg-gradient-to-b from-bark/70 to-transparent'}`}>
        <div className="container-content flex items-center justify-between h-16 md:h-20 gap-6">
          <Link href="/" className="flex items-center gap-3 shrink-0">
            <Image src="/logo-white.png" alt="" width={36} height={36} className="w-8 h-8 md:w-9 md:h-9 object-contain brightness-0 invert" />
            <span className="font-display text-parchment text-base">Wells Gray Resort</span>
          </Link>
          <nav aria-label="Main" className="hidden lg:flex items-center gap-7">
            {links.map(({ href, label }) => (
              <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined}
                className={`font-body text-sm py-2 border-b-2 transition-colors ${pathname === href ? 'text-parchment border-ember' : 'text-parchment/90 border-transparent hover:text-white hover:border-parchment/50'}`}>
                {label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            {!pathname.startsWith('/book') && <Link href="/book" className="btn-ember !px-4 md:!px-6">Book</Link>}
            <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="menu" aria-label={open ? 'Close menu' : 'Open menu'}
              className="lg:hidden w-11 h-11 -mr-3 grid place-items-center">
              <span className="relative block w-6 h-4">
                <span className={`absolute left-0 w-6 h-0.5 bg-parchment transition-transform duration-200 ${open ? 'top-[7px] rotate-45' : 'top-0'}`} />
                <span className={`absolute left-0 top-[7px] w-6 h-0.5 bg-parchment transition-opacity duration-200 ${open ? 'opacity-0' : ''}`} />
                <span className={`absolute left-0 w-6 h-0.5 bg-parchment transition-transform duration-200 ${open ? 'top-[7px] -rotate-45' : 'top-[14px]'}`} />
              </span>
            </button>
          </div>
        </div>
      </header>

      <div id="menu" className={`lg:hidden fixed inset-0 z-[45] bg-navy overflow-y-auto pt-20 pb-10 transition-opacity duration-200 ${open ? 'opacity-100' : 'invisible opacity-0'}`}>
        <nav aria-label="Main" className="container-content flex flex-col">
          {links.map(({ href, label }) => (
            <Link key={href} href={href} onClick={() => setOpen(false)} className="font-display text-parchment text-3xl py-3 border-b border-parchment/15">{label}</Link>
          ))}
          <Link href="/member" onClick={() => setOpen(false)} className="font-body text-parchment text-lg mt-8">Your account</Link>
          <a href={PHONE_HREF} className="font-body text-parchment text-lg mt-5">Call {PHONE}</a>
        </nav>
      </div>
    </>
  )
}
