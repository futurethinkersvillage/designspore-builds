import Link from 'next/link'
import { canManage, requireStaff } from '@/lib/admin/auth'
import { paymentsMode } from '@/lib/pay/stripe'
import { Desk, type Search } from '../ui'

export default async function More({ searchParams: q }: { searchParams: Search }) {
  const staff = await requireStaff()
  const links = [
    ...(paymentsMode() !== 'off' ? [['/admin/closed', 'Closed spots', 'Close a spot for repair, or open it again.']] : []),
    ['/admin/prices', 'Prices', 'The price list, and special prices for some dates.'],
    ['/admin/settings', 'Settings', 'The annual membership offer, and the day that a season opens.'],
    ['/admin/switch', 'Leave Checkfront', 'Copy all stays to this site, and stop using Checkfront.'],
  ]
  return (
    <Desk staff={staff} q={q}>
      <h1 className="heading-h2 mb-6">More</h1>
      {!canManage(staff) && <p className="mb-6">Only a manager can change these.</p>}
      <ul className="rounded-lg bg-white border border-bark/15 divide-y divide-bark/15 max-w-3xl">{links.map(([href, name, text]) => (
        <li key={href} className="p-4 md:p-5"><Link href={href} className="font-semibold underline underline-offset-4 inline-block py-1">{name}</Link><p className="text-bark/80">{text}</p></li>
      ))}</ul>
    </Desk>
  )
}
