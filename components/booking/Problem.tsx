import Link from 'next/link'
import Notice, { CantCheck, NotOpen } from './Notice'

export default function Problem({ kind, back, opens }: { kind: 'dates' | 'offline' | 'gone' | 'not-open'; back: string; opens?: string }) {
  if (kind === 'offline') return <CantCheck />
  if (kind === 'not-open') return <NotOpen day={opens!} />
  return (
    <Notice title={kind === 'dates' ? 'Choose your dates first' : 'That spot is no longer free'}>
      <Link href={back} className="underline underline-offset-4">{kind === 'dates' ? 'Set your dates' : 'See what is free on your dates'}</Link>
    </Notice>
  )
}
