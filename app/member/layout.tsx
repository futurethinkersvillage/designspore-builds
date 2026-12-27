import type { Metadata } from 'next'
import BookLayout from '../book/layout'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Your Account', robots: { index: false, follow: false }, referrer: 'same-origin' }
export default BookLayout
