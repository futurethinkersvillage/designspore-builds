import type { Notice } from '@/lib/guest/guide'

/** Text that staff wrote. Empty lines make paragraphs. */
export function Text({ text, className = '' }: { text: string; className?: string }) {
  return <>{text.split(/\n\s*\n/).map((p, i) => <p key={i} className={`${i ? 'mt-3' : ''} whitespace-pre-line ${className}`}>{p}</p>)}</>
}

export default function Notices({ list }: { list: Notice[] }) {
  if (!list.length) return null
  return (
    <section aria-label="Notices" className="space-y-4 mb-10 font-body">{list.map(n => (
      <div key={n.id} className={`rounded-lg p-5 ${n.urgent ? 'bg-parchment text-bark border-2 border-rust' : 'border border-parchment/25'}`}>
        <h2 className="font-display text-xl">{n.title}</h2>
        {n.body && <div className="mt-2 max-w-prose"><Text text={n.body} /></div>}
      </div>
    ))}</section>
  )
}
