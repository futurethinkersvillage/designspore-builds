'use server'

import { headers } from 'next/headers'
import { answerQuestion, type Answer } from './assistant'
import { limiter } from './ratelimit'
import { note } from './track'

const tooMany = limiter(12)

export async function askQuestion(question: string): Promise<Answer | null> {
  if (typeof question !== 'string' || !question.trim() || tooMany({ headers: headers() })) return null
  try {
    const a = await answerQuestion(question.trim())
    // We count questions. We do not keep what the guest wrote.
    await note('question', { answered: a !== null, office: a?.office ?? true })
    return a
  } catch (err) {
    console.error('[assistant]', err instanceof Error ? err.message.slice(0, 200) : err)
    return null
  }
}
