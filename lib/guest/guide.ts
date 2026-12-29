import 'server-only'
import { isDbConfigured, query } from '@/lib/db'
import { resortToday } from '@/lib/booking/season'

export interface Notice { id: string; title: string; body: string; urgent: boolean; from: string; to: string | null }
export interface Section { id: string; title: string; body: string; sort: number }

const NOTICE = `SELECT id, title, body, urgent, starts_on::text AS "from", ends_on::text AS "to" FROM notices`
export const activeNotices = async (today = resortToday()): Promise<Notice[]> => !isDbConfigured() ? [] :
  query<Notice>(`${NOTICE} WHERE starts_on <= $1 AND (ends_on IS NULL OR ends_on >= $1) ORDER BY urgent DESC, created_at DESC`, [today])
    .catch(err => { console.error('[guide] notices failed:', err instanceof Error ? err.message : err); return [] })
export const allNotices = (today = resortToday()) => query<Notice>(`${NOTICE} WHERE ends_on IS NULL OR ends_on >= $1 ORDER BY starts_on, created_at`, [today])
export const sections = () => query<Section>('SELECT id, title, body, sort FROM guide_sections ORDER BY sort, title')

const isId = (s: string) => /^[0-9a-f-]{36}$/.test(s)
export const addNotice = (staffId: string, n: Omit<Notice, 'id'>) =>
  query('INSERT INTO notices (title, body, urgent, starts_on, ends_on, created_by) VALUES ($1, $2, $3, $4, $5, $6)', [n.title.trim().slice(0, 120), n.body.trim().slice(0, 2000), n.urgent, n.from, n.to, staffId])
/** Yesterday becomes its last day, so there is a record of what guests were told. */
export const endNotice = async (id: string, today = resortToday()) => { if (isId(id)) await query(`DELETE FROM notices WHERE id = $1 AND starts_on >= $2`, [id, today]), await query(`UPDATE notices SET ends_on = $2::date - 1 WHERE id = $1`, [id, today]) }

export async function saveSection(staffId: string, s: Section): Promise<void> {
  const v = [s.title.trim().slice(0, 120), s.body.trim().slice(0, 4000), Number.isInteger(s.sort) ? s.sort : 0, staffId]
  if (isId(s.id)) await query('UPDATE guide_sections SET title = $1, body = $2, sort = $3, updated_by = $4, updated_at = now() WHERE id = $5', [...v, s.id])
  else await query('INSERT INTO guide_sections (title, body, sort, updated_by) VALUES ($1, $2, $3, $4)', v)
}
export const removeSection = async (id: string) => { if (isId(id)) await query('DELETE FROM guide_sections WHERE id = $1', [id]) }
