import { randomUUID } from 'crypto'
import Link from 'next/link'
import { requireStaff } from '@/lib/admin/auth'
import { longDate, resortToday } from '@/lib/booking/season'
import { allNotices, sections, type Section } from '@/lib/guest/guide'
import { endNoticeAction, noticeAction, sectionAction } from '../actions'
import SubmitButton from '../SubmitButton'
import { Card, Desk, Label, field, type Search } from '../ui'

export default async function Notices({ searchParams: q }: { searchParams: Search }) {
  const staff = await requireStaff()
  const today = resortToday()
  const [notices, list] = await Promise.all([allNotices(today), sections()])
  return (
    <Desk staff={staff} q={q}>
      <h1 className="heading-h2 mb-2">Notices and guest guide</h1>
      <p className="mb-8 max-w-prose">Guests read these on the <Link href="/guide" className="underline underline-offset-4">guest guide</Link>. Notices are also on the page where guests find their site.</p>
      <div className="grid lg:grid-cols-2 gap-8 items-start mb-12">
        <Card title="Add a notice">
          <form key={randomUUID()} action={noticeAction} className="space-y-4">
            <Label text="Title"><input name="title" required maxLength={120} placeholder="Campfire ban" className={field} /></Label>
            <Label text="Text"><textarea name="body" rows={4} maxLength={2000} className={field} /></Label>
            <div className="grid sm:grid-cols-2 gap-4">
              <Label text="First day"><input type="date" name="from" required defaultValue={today} className={field} /></Label>
              <Label text="Last day (empty = until you end it)"><input type="date" name="to" min={today} className={field} /></Label>
            </div>
            <label className="flex items-start gap-3 min-h-[44px]"><input type="checkbox" name="urgent" className="w-5 h-5 mt-0.5" /><span>Important. It goes first, and into the arrival email.</span></label>
            <SubmitButton>Add the notice</SubmitButton>
          </form>
        </Card>
        <Card title="Notices now and later">
          {notices.length === 0 ? <p>There are no notices.</p> : <ul className="divide-y divide-bark/15">{notices.map(n => (
            <li key={n.id} className="py-3 flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0"><p className="font-semibold">{n.title}{n.urgent && ' (important)'}</p><p className="whitespace-pre-line break-words">{n.body}</p><p className="text-sm text-bark/80">{n.from > today ? `Starts ${longDate(n.from)}. ` : ''}{n.to ? `Last day ${longDate(n.to)}` : 'Until you end it'}</p></div>
              <form action={endNoticeAction}><input type="hidden" name="id" value={n.id} /><SubmitButton quiet>End it</SubmitButton></form>
            </li>
          ))}</ul>}
        </Card>
      </div>
      <h2 className="font-display text-2xl mb-2">Guest guide</h2>
      <p className="mb-6 max-w-prose">Leave an empty line to start a new paragraph. Lower numbers come first.</p>
      <div className="grid lg:grid-cols-2 gap-6 items-start">
        {list.map(s => <Edit key={`${s.id}${s.title}${s.body.length}${s.sort}`} s={s} />)}
        <Edit key={`new${list.length}`} s={{ id: '', title: '', body: '', sort: (list.at(-1)?.sort ?? 0) + 1 }} />
      </div>
    </Desk>
  )
}

function Edit({ s }: { s: Section }) {
  return (
    <form action={sectionAction} className="rounded-lg bg-white border border-bark/15 p-5 space-y-4">
      <input type="hidden" name="id" value={s.id} />
      <div className="grid grid-cols-[1fr_5.5rem] gap-4">
        <Label text={s.id ? 'Title' : 'Title of a new part'}><input name="title" maxLength={120} defaultValue={s.title} className={field} /></Label>
        <Label text="Number"><input name="sort" type="number" defaultValue={s.sort} className={field} /></Label>
      </div>
      <Label text="Text"><textarea name="body" rows={5} maxLength={4000} defaultValue={s.body} className={field} /></Label>
      <div className="flex flex-wrap gap-3"><SubmitButton>{s.id ? 'Save' : 'Add'}</SubmitButton>{s.id && <button name="remove" value="1" className="btn-outline-dark min-h-[48px]">Remove</button>}</div>
    </form>
  )
}
