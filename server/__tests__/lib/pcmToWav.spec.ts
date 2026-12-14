import { describe, expect, test } from 'vitest'

import { pcmToWav } from '@/lib/pcmToWav'

describe('pcmToWav', () => {
  test('writes a header that describes the clip, then the clip itself', () => {
    const pcm = Buffer.alloc(3200, 7)
    const wav = pcmToWav(pcm, 16_000)

    expect(wav).toHaveLength(44 + 3200)
    expect(wav.toString('ascii', 0, 4)).toBe('RIFF')
    expect(wav.readUInt32LE(4)).toBe(36 + 3200)
    expect(wav.toString('ascii', 8, 16)).toBe('WAVEfmt ')
    expect(wav.readUInt32LE(16), 'size of the format block').toBe(16)
    expect(wav.readUInt16LE(20), 'PCM').toBe(1)
    expect(wav.readUInt16LE(22), 'mono').toBe(1)
    expect(wav.readUInt32LE(24), 'sample rate').toBe(16_000)
    expect(wav.readUInt32LE(28), 'bytes per second').toBe(32_000)
    expect(wav.readUInt16LE(32), 'bytes per sample').toBe(2)
    expect(wav.readUInt16LE(34), 'bits per sample').toBe(16)
    expect(wav.toString('ascii', 36, 40)).toBe('data')
    expect(wav.readUInt32LE(40)).toBe(3200)
    expect(wav.subarray(44)).toEqual(pcm)
  })

  test('follows the sample rate it is given', () => {
    const wav = pcmToWav(Buffer.alloc(0), 48_000)
    expect(wav).toHaveLength(44)
    expect(wav.readUInt32LE(24)).toBe(48_000)
    expect(wav.readUInt32LE(28)).toBe(96_000)
  })
})
