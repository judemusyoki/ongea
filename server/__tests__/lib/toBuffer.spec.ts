import { describe, expect, test } from 'vitest'

import { toBuffer } from '@/lib/toBuffer'

describe('toBuffer', () => {
  test('returns a Buffer unchanged', () => {
    const data = Buffer.from([1, 2, 3])
    expect(toBuffer(data)).toBe(data)
  })

  test('joins a fragmented frame in order', () => {
    expect(toBuffer([Buffer.from([1, 2]), Buffer.from([3])])).toEqual(Buffer.from([1, 2, 3]))
  })

  test('wraps an ArrayBuffer', () => {
    expect(toBuffer(Uint8Array.from([1, 2, 3]).buffer)).toEqual(Buffer.from([1, 2, 3]))
  })
})
