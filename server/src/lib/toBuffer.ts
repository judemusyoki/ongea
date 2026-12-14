// Third-party
import type { RawData } from 'ws'

/** Flattens whatever shape `ws` delivered a frame in into one Buffer. */
export const toBuffer = (data: RawData): Buffer => {
  if (Buffer.isBuffer(data)) return data
  return Array.isArray(data) ? Buffer.concat(data) : Buffer.from(data)
}
