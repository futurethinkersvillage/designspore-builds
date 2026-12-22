'use client'

import { useFormStatus } from 'react-dom'

/** Locks while the form is on its way, so a double press does nothing. */
export default function SubmitButton({ children, quiet = false }: { children: React.ReactNode; quiet?: boolean }) {
  const { pending } = useFormStatus()
  return <button type="submit" disabled={pending} className={`${quiet ? 'btn-outline-dark' : 'btn-ember'} min-h-[48px] text-base justify-center disabled:opacity-60`}>{pending ? 'One moment…' : children}</button>
}
