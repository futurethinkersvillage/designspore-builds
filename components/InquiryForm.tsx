'use client'

import { useState } from 'react'
import { EMAIL, PHONE, PHONE_HREF } from '@/lib/contact'

const input = 'w-full min-h-[48px] px-4 py-3 bg-white border border-bark/40 rounded text-bark font-body text-base focus:border-rust outline-none'

/** Contact form and village waitlist. Both post to /api/inquiry. */
export default function InquiryForm({ kind }: { kind: 'contact' | 'village' }) {
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle')
  const [error, setError] = useState('')
  const year = new Date().getFullYear()

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setState('sending')
    setError('')
    try {
      const res = await fetch('/api/inquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, ...Object.fromEntries(new FormData(e.currentTarget)) }),
      })
      if (res.ok) return setState('sent')
      const body = await res.json().catch(() => null)
      setError(body?.error ?? '')
    } catch { /* offline: the message below covers it */ }
    setState('failed')
  }

  if (state === 'sent') {
    return (
      <div role="status" className="border border-forest bg-forest/10 rounded-lg p-6">
        <p className="font-display text-2xl">{kind === 'village' ? 'You are on the list' : 'We have your message'}</p>
        <p className="font-body text-stone mt-2">We will reply by email. If it is urgent, call <a href={PHONE_HREF} className="underline">{PHONE}</a>.</p>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="on-light space-y-5">
      <div className="grid sm:grid-cols-2 gap-5">
        <Label text="Name"><input name="name" required maxLength={100} autoComplete="name" className={input} /></Label>
        <Label text="Email"><input name="email" type="email" required maxLength={200} autoComplete="email" className={input} /></Label>
      </div>
      <div className="grid sm:grid-cols-2 gap-5">
        <Label text="Phone (optional)"><input name="phone" type="tel" maxLength={40} autoComplete="tel" className={input} /></Label>
        {kind === 'contact' ? (
          <Label text="What is it about?">
            <select name="topic" className={input} defaultValue="Booking a stay">
              {['Booking a stay', 'Weddings or events', 'Golf rates and passes', 'Seasonal Village', 'Something else'].map(t => <option key={t}>{t}</option>)}
            </select>
          </Label>
        ) : (
          <Label text="First season">
            <select name="topic" className={input} defaultValue="Not sure yet">
              {['Not sure yet', `${year + 1} season`, `${year + 2} season`].map(t => <option key={t}>{t}</option>)}
            </select>
          </Label>
        )}
      </div>
      <Label text={kind === 'contact' ? 'Message' : 'What brings you here? (optional)'}>
        <textarea name="message" rows={5} required={kind === 'contact'} maxLength={4000} className={input} />
      </Label>
      {/* Left empty by people, filled in by spam robots. */}
      <div className="absolute -left-[9999px]" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      {state === 'failed' && (
        <p role="alert" className="font-body text-bark bg-rust/10 border border-rust rounded p-4">
          {error || 'Your message was not sent.'} You can also email <a href={`mailto:${EMAIL}`} className="underline">{EMAIL}</a> or call <a href={PHONE_HREF} className="underline">{PHONE}</a>.
        </p>
      )}
      <button type="submit" disabled={state === 'sending'} className="btn-ember min-h-[48px] !px-8 disabled:opacity-70">
        {state === 'sending' ? 'Sending…' : kind === 'village' ? 'Join the waitlist' : 'Send message'}
      </button>
    </form>
  )
}

function Label({ text, children }: { text: string; children: React.ReactNode }) {
  return <label className="block"><span className="block font-body text-sm font-semibold mb-1.5">{text}</span>{children}</label>
}
