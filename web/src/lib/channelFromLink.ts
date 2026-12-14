// Lib
import { normaliseChannel } from '@/lib/normaliseChannel'

/** The channel named in the page address (`#ops`), or an empty string if there is none. */
export const channelFromLink = (): string => {
  try {
    return normaliseChannel(decodeURIComponent(location.hash.slice(1)))
  } catch {
    return ''
  }
}
