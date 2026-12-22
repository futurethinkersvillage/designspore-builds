import type { Metadata } from 'next'

export const dynamic = 'force-dynamic'
// Not 'no-referrer': that removes the Origin header, and Next.js then refuses a form
// that is sent before the page has finished loading.
export const metadata: Metadata = { title: 'Resort desk', robots: { index: false, follow: false }, referrer: 'same-origin' }

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="on-light bg-parchment text-bark font-body text-base min-h-[100dvh]">{children}</div>
}
