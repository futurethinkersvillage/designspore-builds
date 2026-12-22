import Link from 'next/link'

export default function CtaBand({ text, href = '/book', label = 'Check your dates' }: { text: string; href?: string; label?: string }) {
  return (
    <section className="section-forest py-14">
      <div className="container-content flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <p className="font-display text-parchment text-2xl text-balance">{text}</p>
        <Link href={href} className="btn-ember shrink-0 self-start sm:self-auto">{label}</Link>
      </div>
    </section>
  )
}
