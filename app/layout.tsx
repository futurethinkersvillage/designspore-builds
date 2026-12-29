import { Suspense } from 'react'
import Track from '@/components/Track'
import type { Metadata } from 'next'
import localFont from 'next/font/local'
import './globals.css'
import Nav from '@/components/Nav'
import Footer from '@/components/Footer'

// Variable font files (SIL Open Font License), kept here so that a build never waits for Google.
const fraunces = localFont({ src: './fonts/fraunces.woff2', variable: '--font-fraunces', display: 'swap', weight: '300 700', adjustFontFallback: 'Times New Roman' })
const plusJakarta = localFont({ src: './fonts/plus-jakarta-sans.woff2', variable: '--font-plus-jakarta', display: 'swap', weight: '400 700' })
const outfit = localFont({ src: './fonts/outfit.woff2', variable: '--font-outfit', display: 'swap', weight: '300 700', preload: false })

// Staging must stay out of search results. Set SITE_LIVE=1 on the real domain.
const live = process.env.SITE_LIVE === '1'

export const metadata: Metadata = {
  metadataBase: new URL(live ? 'https://wellsgrayresort.ca' : 'https://wellsgrayresort.designspore.co'),
  title: {
    default: 'Wells Gray Golf & RV Resort, Clearwater, BC',
    template: '%s | Wells Gray Resort',
  },
  description:
    'Creekside camping, glamping domes, forest cabins, 9-hole golf, wood-fired sauna, and a private lake, surrounded by Wells Gray Park in Clearwater, BC, Canada.',
  keywords: [
    'Wells Gray Resort',
    'glamping BC',
    'camping Clearwater BC',
    'RV park Wells Gray Provincial Park',
    'golf resort BC interior',
    'seasonal village BC',
    'weddings venue Clearwater',
  ],
  openGraph: {
    type: 'website',
    locale: 'en_CA',
    url: 'https://wellsgrayresort.ca',
    siteName: 'Wells Gray Golf & RV Resort',
    images: [
      {
        url: '/images/og.jpg',
        width: 1200,
        height: 630,
        alt: 'The glamping dome at Wells Gray Resort under a pink evening sky',
      },
    ],
  },
  twitter: { card: 'summary_large_image' },
  robots: { index: live, follow: live },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${plusJakarta.variable} ${outfit.variable}`}>
      <body>
        <a href="#main-content" className="skip-link">Skip to content</a>
        <Nav />
        <main id="main-content">{children}</main>
        <Footer />
        <Suspense fallback={null}><Track /></Suspense>
      </body>
    </html>
  )
}
