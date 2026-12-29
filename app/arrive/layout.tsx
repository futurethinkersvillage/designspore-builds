import type { Metadata } from 'next'
import BookLayout from '../book/layout'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Find Your Site', description: 'See your site on the map with your reservation code and last name.', referrer: 'same-origin' }
export default BookLayout
