// Constants
import { CHANNEL_MAX_CHARS } from '@/constants/store'

/** Turns whatever was typed into a valid channel name: lowercase, hyphens for spaces, nothing else unusual. */
export const normaliseChannel = (raw: string): string => {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, CHANNEL_MAX_CHARS)
}
