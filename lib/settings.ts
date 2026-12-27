import 'server-only'
import { isDbConfigured, query } from '@/lib/db'

/** Things that staff change in the console. A missing row means the value here. */
export interface Settings {
  /** Where prices and free spots come from. 'own' counts only while payments are on. */
  source: 'checkfront' | 'own'
  /** The annual membership. Hidden until someone turns it on. */
  annual: { on: boolean; individual: number; household: number; percent: number }
  /** Season year -> the first day the public can book it. No entry = open. */
  opens: Record<string, string>
}
const DEFAULTS: Settings = {
  source: 'checkfront',
  annual: { on: false, individual: 20000, household: 35000, percent: 0 },
  opens: {},
}

const KEEP_MS = 5_000
let cache: { at: number; rows: Map<string, unknown> } | null = null
export const forgetSettings = () => { cache = null }

export async function setting<K extends keyof Settings>(key: K): Promise<Settings[K]> {
  if (!isDbConfigured()) return DEFAULTS[key]
  if (!cache || Date.now() - cache.at > KEEP_MS) {
    try {
      const rows = await query<{ key: string; value: unknown }>('SELECT key, value FROM settings')
      cache = { at: Date.now(), rows: new Map(rows.map(r => [r.key, r.value])) }
    } catch (err) {
      // The public pages must work without the database. Old settings are better than none.
      console.error('[settings] lookup failed:', err instanceof Error ? err.message : err)
      cache = { at: Date.now(), rows: cache?.rows ?? new Map() }
    }
  }
  return (cache.rows.get(key) as Settings[K] | undefined) ?? DEFAULTS[key]
}

export async function saveSetting<K extends keyof Settings>(staffId: string, key: K, value: Settings[K]): Promise<void> {
  await query(`INSERT INTO settings (key, value, updated_by) VALUES ($1, $2, $3)
    ON CONFLICT (key) DO UPDATE SET value = $2, updated_by = $3, updated_at = now()`, [key, JSON.stringify(value), staffId])
  await query(`INSERT INTO audit_log (actor_staff, action, entity, after) VALUES ($1, 'setting', 'settings', $2)`, [staffId, JSON.stringify({ key, value })])
  forgetSettings()
}
