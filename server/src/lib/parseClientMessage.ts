// Lib
import { isLanguage } from '@/lib/isLanguage'

// Types
import type { ClientMessage } from '@ongea/shared/types'

/** Validates a text frame from a client. Returns null for anything that is not a well-formed message. */
export const parseClientMessage = (text: string): ClientMessage | null => {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    return null
  }
  if (typeof value !== 'object' || value === null) return null
  const m = value as Record<string, unknown>
  switch (m.type) {
    case 'join':
      return typeof m.channel === 'string' && typeof m.name === 'string'
        ? { type: 'join', channel: m.channel, name: m.name }
        : null
    case 'leave':
    case 'ptt_down':
    case 'ptt_up':
      return { type: m.type }
    case 'client_transcript':
      return typeof m.transmissionId === 'string' && typeof m.text === 'string'
        ? { type: 'client_transcript', transmissionId: m.transmissionId, text: m.text }
        : null
    case 'catch_up':
      if (m.since === undefined) return { type: 'catch_up' }
      return typeof m.since === 'number' && Number.isFinite(m.since)
        ? { type: 'catch_up', since: m.since }
        : null
    case 'set_language':
      // Only codes from the shared list get through, so this value is safe to turn into a prompt.
      return m.language === null || isLanguage(m.language)
        ? { type: 'set_language', language: m.language }
        : null
    default:
      return null
  }
}
