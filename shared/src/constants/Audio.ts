/** The one audio format on the wire: binary WebSocket frames carry it with no header. */
export const AUDIO = {
  sampleRate: 16_000,
  channels: 1,
  /** Signed 16-bit little-endian PCM. */
  format: 'pcm_s16le',
} as const
