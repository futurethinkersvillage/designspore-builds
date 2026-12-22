export interface Guest { name: string; email: string; phone: string; rig: string; lengthFt: number | null; notes: string }

const line = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\r\n\t]+/g, ' ').trim().slice(0, max) : '')

/** Cleans the payment form. Returns a sentence for the guest when something is missing. */
export function readGuest(b: Record<string, unknown>, needsLength: boolean): { guest: Guest } | { error: string } {
  const len = Math.trunc(Number(b.lengthFt))
  const guest: Guest = {
    name: line(b.name, 100), email: line(b.email, 200).toLowerCase(), phone: line(b.phone, 40), rig: line(b.rig, 40),
    lengthFt: len >= 8 && len <= 60 ? len : null,
    notes: typeof b.notes === 'string' ? b.notes.trim().slice(0, 1000) : '',
  }
  if (!guest.name) return { error: 'Add your name.' }
  if (!/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]{2,}$/.test(guest.email)) return { error: 'Check your email address.' }
  if (guest.phone.replace(/\D/g, '').length < 10) return { error: 'Add a phone number with the area code.' }
  if (needsLength && !guest.lengthFt) return { error: 'Add the total length of your RV, from 8 to 60 feet.' }
  if (b.agree !== true) return { error: 'Read and accept the cancellation policy.' }
  return { guest }
}
