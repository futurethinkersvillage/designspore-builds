import { paymentsMode } from '@/lib/pay/stripe'

export default function TestBanner() {
  if (paymentsMode() !== 'test') return null
  return <p role="note" className="bg-parchment text-bark font-body text-sm text-center px-6 py-3"><strong>Test mode.</strong> No money moves, and no stay is reserved. To reserve a real stay, call <span className="whitespace-nowrap">(250) 674-0009</span>.</p>
}
