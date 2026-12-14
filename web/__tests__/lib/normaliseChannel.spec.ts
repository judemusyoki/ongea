import { describe, expect, test } from 'vitest'

import { normaliseChannel } from '@/lib/normaliseChannel'

describe('normaliseChannel', () => {
  test('lowercases, trims and turns spaces into hyphens', () => {
    expect(normaliseChannel('  Night Shift  ')).toBe('night-shift')
    expect(normaliseChannel('Gate   Two')).toBe('gate-two')
  })

  test('drops characters a channel name cannot hold', () => {
    expect(normaliseChannel('ops!@#/team_1')).toBe('opsteam_1')
  })

  test('cuts the name at 32 characters', () => {
    expect(normaliseChannel('a'.repeat(40))).toHaveLength(32)
  })
})
