import Link from 'next/link'
import Notice, { CantCheck } from './Notice'

export default function Problem({ kind, back }: { kind: 'dates' | 'offline' | 'gone'; back: string }) {
  if (kind === 'offline') return <CantCheck />
  return (
    <Notice title={kind === 'dates' ? 'Choose your dates first' : 'That spot is no longer free'}>
      <Link href={back} className="underline underline-offset-4">{kind === 'dates' ? 'Set your dates' : 'See what is free on your dates'}</Link>
    </Notice>
  )
}
