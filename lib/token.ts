import 'server-only'
import { createHash, randomBytes } from 'crypto'

/** Sign-in secrets: the browser keeps the token, the database only its hash. */
export const newToken = () => randomBytes(32).toString('base64url')
export const hash = (t: string) => createHash('sha256').update(t).digest('hex')
