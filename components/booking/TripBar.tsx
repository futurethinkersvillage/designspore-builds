'use client'

import { useState } from 'react'
import { shortDate } from '@/lib/booking/trip'
import type { Trip } from '@/lib/booking/types'
import SearchBar from './SearchBar'

/** Dates stay in view, and editable, on every booking page. */
export default function TripBar({ trip, action }: { trip: Trip; action: string }) {
  const [open, setOpen] = useState(!trip.from)
  return (
    <div className="sticky top-16 md:top-20 z-40 bg-bark border-b border-parchment/15">
      <div className="container-content py-3">
        {open ? (
          <div className="flex flex-col lg:flex-row lg:items-start gap-2">
            <SearchBar from={trip.from} to={trip.to} guests={trip.guests} action={action}
              submitLabel={trip.from ? 'Update' : 'Check dates'} onDone={() => setOpen(false)} />
            {trip.from && (
              <button type="button" onClick={() => setOpen(false)} className="font-body text-sm text-parchment/80 hover:text-parchment px-3 py-3 self-start">Cancel</button>
            )}
          </div>
        ) : (
          <button type="button" onClick={() => setOpen(true)} className="w-full min-h-[44px] flex items-center justify-between gap-4 text-left font-body text-sm">
            <span className="text-parchment">
              {shortDate(trip.from!)} – {shortDate(trip.to!)}
              <span className="text-parchment/70"> · {trip.nights} {trip.nights === 1 ? 'night' : 'nights'} · {trip.guests} {trip.guests === 1 ? 'guest' : 'guests'}</span>
            </span>
            <span className="text-[#E08A52] underline underline-offset-4 shrink-0">Change</span>
          </button>
        )}
      </div>
    </div>
  )
}
