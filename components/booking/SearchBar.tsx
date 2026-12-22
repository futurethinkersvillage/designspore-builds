'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { addDays, firstBookableNight, inSeason, isIsoDate, longDate, resortToday } from '@/lib/booking/season'

interface Props {
  from?: string | null
  to?: string | null
  guests?: number
  /** Where a search goes. Defaults to the list of stays. */
  action?: string
  submitLabel?: string
  onDone?: () => void
}

/** Dates and guests. The one form that starts, or changes, every booking. */
export default function SearchBar({ from, to, guests = 2, action = '/book', submitLabel = 'Check dates', onDone }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  // Dates depend on today, so they are set in the browser and never baked into the page.
  const [first, setFirst] = useState<string | null>(null)
  const [f, setF] = useState(from ?? '')
  const [t, setT] = useState(to ?? '')
  const [g, setG] = useState(guests)
  const [error, setError] = useState('')

  useEffect(() => {
    const today = resortToday()
    const tomorrow = addDays(today, 1)
    setFirst(firstBookableNight(today))
    // In season, suggest tomorrow. In winter, leave the dates empty.
    if (!from && inSeason(tomorrow)) {
      setF(tomorrow)
      setT(addDays(tomorrow, 2))
    }
  }, [from])

  function arrive(v: string) {
    setF(v)
    setError('')
    if (isIsoDate(v) && (!t || t <= v)) setT(addDays(v, 2))
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!isIsoDate(f) || !isIsoDate(t)) return setError('Choose an arrival date and a departure date.')
    if (first && f < first) return setError(`The first night you can book is ${longDate(first)}.`)
    if (t <= f) return setError('Your departure must be after your arrival.')
    if (t > addDays(f, 60)) return setError('For a stay longer than 60 nights, call us at (250) 674-0009.')
    router.push(`${action}?from=${f}&to=${t}&guests=${g}`)
    if (pathname === action) onDone?.()
  }

  const offSeason = first !== null && !inSeason(resortToday())

  return (
    <form onSubmit={submit} noValidate className="w-full max-w-3xl bg-bark/85 border border-parchment/20 rounded-lg p-3 md:p-4">
      <div className="grid grid-cols-2 sm:grid-cols-[1fr_1fr_8.5rem_auto] gap-2 sm:gap-3">
        <Field label="Arrive">
          <input type="date" value={f} min={first ?? undefined} onChange={e => arrive(e.target.value)} className={control} />
        </Field>
        <Field label="Depart">
          <input type="date" value={t} min={isIsoDate(f) ? addDays(f, 1) : first ?? undefined} onChange={e => { setT(e.target.value); setError('') }} className={control} />
        </Field>
        <Field label="Guests 12+">
          <select value={g} onChange={e => setG(Number(e.target.value))} className={control}>
            {[1, 2, 3, 4, 5, 6].map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </Field>
        <button type="submit" className="btn-ember justify-center whitespace-nowrap">{submitLabel}</button>
      </div>
      {error ? (
        <p role="alert" className="font-body text-sm text-[#F2B48C] mt-3 px-1">{error}</p>
      ) : offSeason ? (
        <p className="font-body text-sm text-parchment/80 mt-3 px-1">
          We are closed for the winter. You can book for {longDate(first)} and later.
        </p>
      ) : null}
    </form>
  )
}

const control = 'w-full min-h-[28px] bg-transparent text-parchment font-body text-base sm:text-sm outline-none [color-scheme:dark]'

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block bg-bark border border-parchment/20 rounded px-3 py-2 focus-within:border-ember">
      <span className="block font-body text-xs text-parchment/70 mb-0.5">{label}</span>
      {children}
    </label>
  )
}
