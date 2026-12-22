const STEPS = ['Stay', 'Site', 'Extras', 'Review'] as const

export default function Steps({ now }: { now: (typeof STEPS)[number] }) {
  const at = STEPS.indexOf(now)
  return (
    <ol className="flex gap-x-5 mb-6 font-body text-sm" aria-label="Booking steps">
      {STEPS.map((s, i) => (
        <li key={s} aria-current={i === at ? 'step' : undefined}
          className={i === at ? 'text-parchment font-semibold border-b-2 border-ember pb-1' : 'text-parchment/65 pb-1'}>
          {s}{i < at && <span className="sr-only"> (done)</span>}
        </li>
      ))}
    </ol>
  )
}
