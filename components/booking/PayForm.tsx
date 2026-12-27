'use client'

import { useEffect, useState } from 'react'
import { EQUIPMENT_LABELS } from '@/lib/booking/types'

const input = 'w-full min-h-[48px] px-4 py-3 bg-white border border-bark/40 rounded text-bark font-body text-base focus:border-rust outline-none'

interface Props { slug: string; query: string; total: number; dueText: string; restText: string | null; policy: string; rv: boolean
  /** The signed-in guest. */
  known?: { name: string; email: string; phone: string }; nothingDue?: boolean }

/** Guest details, then Stripe's payment page. */
export default function PayForm({ slug, query, total, dueText, restText, policy, rv, known, nothingDue = false }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [paid, setPaid] = useState<string | null>(null)
  const [rig, setRig] = useState({ type: '', length: '' })

  // The site picker already asked for the RV. Don't ask again.
  useEffect(() => {
    try {
      const r = JSON.parse(sessionStorage.getItem('wgr-rig') ?? 'null')
      if (r) setRig({ type: r.type ? EQUIPMENT_LABELS[r.type as keyof typeof EQUIPMENT_LABELS] ?? '' : '', length: r.lengthFt ? String(r.lengthFt) : '' })
    } catch { /* private window */ }
    // Coming back with the Back button restores the page with the button still busy.
    const wake = (e: PageTransitionEvent) => { if (e.persisted) setBusy(false) }
    window.addEventListener('pageshow', wake)
    return () => window.removeEventListener('pageshow', wake)
  }, [])

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget))
    setBusy(true); setError('')
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...f, agree: f.agree === 'on', slug, query, total, again: paid !== null }),
      })
      const body = await res.json()
      if (res.ok) { window.location.assign(body.url); return }
      setError(body.error)
      if (body.paid) setPaid(body.paid)
    } catch { setError('We could not reach the server. You were not charged. Try again.') }
    setBusy(false)
  }

  return (
    <form onSubmit={submit} className="on-light space-y-4">
      <Label text="Name"><input name="name" required maxLength={100} autoComplete="name" defaultValue={known?.name} className={input} /></Label>
      <Label text="Email"><input name="email" type="email" required maxLength={200} autoComplete="email" defaultValue={known?.email} className={input} /></Label>
      <Label text="Phone"><input name="phone" type="tel" required maxLength={40} autoComplete="tel" defaultValue={known?.phone} className={input} /></Label>
      {rv && (
        <div className="grid grid-cols-2 gap-3">
          <Label text="RV type">
            <select name="rig" value={rig.type} onChange={e => setRig({ ...rig, type: e.target.value })} className={input}>
              <option value="">Choose…</option>{Object.values(EQUIPMENT_LABELS).map(l => <option key={l}>{l}</option>)}
            </select>
          </Label>
          <Label text="Length (ft)"><input name="lengthFt" type="number" inputMode="numeric" min={8} max={60} required value={rig.length} onChange={e => setRig({ ...rig, length: e.target.value })} className={input} /></Label>
        </div>
      )}
      <Label text="Notes for us (optional)"><textarea name="notes" rows={2} maxLength={1000} placeholder="Arrival time, or a time for sauna or golf" className={input} /></Label>
      <label className="flex gap-3 items-start font-body text-sm leading-relaxed cursor-pointer py-1">
        <input type="checkbox" name="agree" required className="mt-0.5 w-5 h-5 shrink-0 accent-rust" /><span>I accept the cancellation policy. {policy}</span>
      </label>
      {error && (
        <p role="alert" className="font-body text-sm text-bark bg-rust/10 border border-rust rounded p-4">
          {error}{paid && <> <a href={paid} className="underline">See your reservation</a>. To book one more, press the button again.</>}
        </p>
      )}
      <button type="submit" disabled={busy} className="btn-ember w-full justify-center min-h-[52px] text-base disabled:opacity-70">{busy ? (nothingDue ? 'One moment…' : 'Opening the payment page…') : nothingDue ? 'Reserve' : `Pay ${dueText}`}</button>
      {nothingDue ? <p className="font-body text-sm text-bark/80">There is nothing left to pay for this stay.</p> : <p className="font-body text-sm text-bark/80">{restText ?? 'You pay in full, because you arrive in less than 30 days.'} Stripe takes your card details. We hold your spot for 30 minutes while you pay.</p>}
    </form>
  )
}

function Label({ text, children }: { text: string; children: React.ReactNode }) {
  return <label className="block"><span className="block font-body text-sm font-semibold mb-1.5">{text}</span>{children}</label>
}
