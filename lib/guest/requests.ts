import 'server-only'
import { query, transaction } from '@/lib/db'
import { GST } from '@/lib/booking/catalog'
import { applyPercent } from '@/lib/engine/money'
import { DeskError } from '@/lib/admin/desk'
import type { Pass } from './pass'

/** Things a guest asks for during the stay: firewood, a sauna time, or help. */
export interface Asked { id: string; what: string; qty: number; price: number | null; wanted: string | null; note: string | null; status: 'new' | 'done' | 'declined' | 'cancelled'; reply: string | null; billed: boolean; at: string }
export interface Waiting extends Asked { code: string; name: string; spot: string; stayId: string | null }

const COLUMNS = `r.id, COALESCE(p.name, 'Question') AS what, r.qty, r.price_cents::float8 AS price, r.wanted, r.note, r.status, r.reply, r.billed, to_char(r.created_at AT TIME ZONE 'America/Vancouver', 'Mon DD, HH12:MI am') AS at`
export const askable = () => query<{ item: number; name: string; price: number; kind: string }>(`SELECT item, name, price_cents::float8 AS price, kind FROM products WHERE kind IN ('extra','office') ORDER BY kind DESC, sort`)
export const askedBy = (code: string) => query<Asked>(`SELECT ${COLUMNS} FROM requests r LEFT JOIN products p ON p.item = r.item WHERE r.code = $1 AND r.status <> 'cancelled' ORDER BY r.created_at DESC LIMIT 20`, [code])
export const waiting = () => query<Waiting>(`SELECT ${COLUMNS}, r.code, r.name, r.spot, r.reservation_id AS "stayId" FROM requests r LEFT JOIN products p ON p.item = r.item WHERE r.status = 'new' ORDER BY r.created_at`)

export async function ask(p: Pass, o: { item: number | null; qty: number; wanted: string; note: string }): Promise<'ok' | 'empty' | 'many'> {
  const note = o.note.trim().slice(0, 1000)
  if (!o.item && !note) return 'empty'
  const [{ n }] = await query<{ n: string }>(`SELECT COUNT(*) AS n FROM requests WHERE code = $1 AND status = 'new'`, [p.code])
  if (Number(n) >= 8) return 'many'
  const [product] = o.item ? await query<{ price: string }>(`SELECT price_cents AS price FROM products WHERE item = $1 AND kind IN ('extra','office')`, [o.item]) : []
  if (o.item && !product) return 'empty'
  await query(`INSERT INTO requests (code, name, spot, reservation_id, item, qty, price_cents, wanted, note) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [p.code, p.name, p.spots.map(s => s.spot).join(', '), p.reservationId, o.item, o.item ? Math.min(20, Math.max(1, Math.trunc(o.qty) || 1)) : 1, product ? Number(product.price) : null, o.wanted.trim().slice(0, 120) || null, note || null])
  return 'ok'
}
/** Only while nobody has worked on it. */
export const takeBack = async (code: string, id: string) => { if (/^[0-9a-f-]{36}$/.test(id)) await query(`UPDATE requests SET status = 'cancelled' WHERE id = $1 AND code = $2 AND status = 'new'`, [id, code]) }

/** Staff finish a request. `bill` puts it on the stay, so the guest pays it with the rest. */
export async function answer(staffId: string, id: string, o: { done: boolean; reply: string; bill: boolean }): Promise<void> {
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new DeskError('We cannot find that request.')
  await transaction(async q => {
    const [r] = await q(`SELECT r.*, p.name AS product FROM requests r LEFT JOIN products p ON p.item = r.item WHERE r.id = $1 FOR UPDATE OF r`, [id])
    if (r?.status !== 'new') throw new DeskError('Someone already finished this request.')
    const bill = o.done && o.bill
    if (bill) {
      if (!r.reservation_id || !r.item) throw new DeskError('This stay has no bill here. Take the payment at the office.')
      const sum = Number(r.price_cents) * Number(r.qty)
      const line = { item: Number(r.item), name: String(r.product), qty: Number(r.qty), price: Number(r.price_cents) / 100 }
      const changed = await q(`UPDATE reservations SET total_cents = total_cents + $2, tax_cents = tax_cents + $3, subtotal_cents = subtotal_cents + $4,
          quote_snapshot = jsonb_set(quote_snapshot, '{extras}', COALESCE(quote_snapshot->'extras', '[]') || $5::jsonb), updated_at = now()
        WHERE id = $1 AND status IN ('confirmed','checked_in') RETURNING id`, [r.reservation_id, sum + applyPercent(sum, GST * 100), applyPercent(sum, GST * 100), sum, JSON.stringify([line])])
      if (!changed.length) throw new DeskError('This stay is closed. Take the payment at the office.')
      await q(`INSERT INTO audit_log (actor_staff, action, entity, entity_id, after) VALUES ($1, 'add_to_bill', 'reservation', $2, $3)`, [staffId, r.reservation_id, JSON.stringify(line)])
    }
    await q(`UPDATE requests SET status = $2, reply = $3, billed = $4, handled_by = $5, handled_at = now() WHERE id = $1`, [id, o.done ? 'done' : 'declined', o.reply.trim().slice(0, 500) || null, bill, staffId])
  })
}
