import 'server-only'
import { promises as fs } from 'fs'
import path from 'path'
import type { SiteMapData } from './types'

export async function siteMap(): Promise<SiteMapData> {
  return JSON.parse(await fs.readFile(path.join(process.cwd(), 'public/booking/map/sites.json'), 'utf8'))
}
