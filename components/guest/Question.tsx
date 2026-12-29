'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import type { Answer } from '@/lib/assistant'
import { askQuestion } from '@/lib/assistant-action'
import { PHONE, PHONE_HREF } from '@/lib/contact'

/** One question, one answer. It says that a computer writes it. */
export default function Question() {
  const [asked, setAsked] = useState('')
  const [answer, setAnswer] = useState<Answer | null | undefined>()
  const [busy, start] = useTransition()
  const send = (f: FormData) => {
    const q = String(f.get('q') ?? '').trim()
    if (!q) return
    setAsked(q); setAnswer(undefined)
    start(async () => { const a = await askQuestion(q).catch(() => null); setAnswer(a) })
  }
  const call = <a href={PHONE_HREF} className="underline underline-offset-4 whitespace-nowrap">{PHONE}</a>
  return (
    <section aria-labelledby="question" className="rounded-lg bg-parchment text-bark p-6 max-w-2xl font-body">
      <h2 id="question" className="font-display text-2xl mb-1">Ask a question</h2>
      <p className="text-sm text-bark/80 mb-4">A computer answers. It can make mistakes, so call us when it is important.</p>
      <form action={send} className="flex flex-col sm:flex-row gap-3">
        <label className="flex-1"><span className="sr-only">Your question</span><input name="q" required maxLength={600} placeholder="Can I bring my dog?" className="w-full min-h-[48px] px-4 py-3 bg-white border border-bark/40 rounded text-bark text-base focus:border-rust outline-none" /></label>
        <button disabled={busy} className="btn-ember min-h-[48px] text-base justify-center disabled:opacity-60">{busy ? 'One moment…' : 'Ask'}</button>
      </form>
      <div aria-live="polite">
        {!busy && answer === null && <p className="mt-5">I cannot answer now. Call us at {call}.</p>}
        {!busy && answer && (
          <div className="mt-5 border-t border-bark/20 pt-5">
            <p className="text-sm text-bark/80">{asked}</p>
            <p className="mt-2 leading-relaxed whitespace-pre-line">{answer.text}</p>
            {answer.stay && <div className="mt-4">
              <p className="font-semibold">{answer.stay.free.length ? `Free from ${answer.stay.from} to ${answer.stay.to}:` : `Nothing is free online from ${answer.stay.from} to ${answer.stay.to}. Call us at `}{!answer.stay.free.length && call}</p>
              <ul className="mt-1">{answer.stay.free.map(s => <li key={s.href}><Link href={s.href} className="underline underline-offset-4 inline-block py-1.5">{s.name}</Link>, from ${s.from.toFixed(0)} a night</li>)}</ul>
            </div>}
            {answer.office && <p className="mt-3">The office can help you: {call}.</p>}
          </div>
        )}
      </div>
    </section>
  )
}
