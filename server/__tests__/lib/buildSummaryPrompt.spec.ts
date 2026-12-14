import { describe, expect, test } from 'vitest'

import { buildSummaryPrompt } from '@/lib/buildSummaryPrompt'
import type { Transmission } from '@ongea/shared/types'
import { ReleaseReason } from '@ongea/shared/constants/ReleaseReason'

const transmission = (
  name: string,
  startedAt: number,
  transcript: string | null,
): Transmission => ({
  id: `${name}-${startedAt}`,
  channel: 'ops',
  speaker: { id: name, name },
  startedAt,
  durationMs: 1_000,
  endReason: ReleaseReason.RELEASED,
  transcript,
})

describe('buildSummaryPrompt', () => {
  test('lists who is asking, the time, and each transmission as "[time] speaker: words"', () => {
    const prompt = buildSummaryPrompt(
      {
        channel: 'ops',
        listener: 'Carol',
        transmissions: [
          transmission('Alice', Date.UTC(2026, 0, 1, 9, 5, 7), 'gate two is clear'),
          transmission('Bob', Date.UTC(2026, 0, 1, 9, 5, 30), 'copy that'),
        ],
      },
      Date.UTC(2026, 0, 1, 9, 6, 0),
    )

    expect(prompt).toBe(
      [
        'Channel: ops',
        'Listener: Carol',
        'Time now: 09:06:00 UTC',
        '',
        'Missed transmissions:',
        '[09:05:07] Alice: gate two is clear',
        '[09:05:30] Bob: copy that',
      ].join('\n'),
    )
  })

  test('an untranscribed transmission becomes an empty line, not the word "null"', () => {
    const prompt = buildSummaryPrompt(
      {
        channel: 'ops',
        listener: 'Carol',
        transmissions: [transmission('Alice', Date.UTC(2026, 0, 1, 9, 5, 7), null)],
      },
      Date.UTC(2026, 0, 1, 9, 6, 0),
    )

    expect(prompt.endsWith('[09:05:07] Alice: ')).toBe(true)
  })

  test('asks for a language only when the listener chose one', () => {
    const base = { channel: 'ops', listener: 'Carol', transmissions: [] }
    const now = Date.UTC(2026, 0, 1, 9, 6, 0)

    const inDanish = buildSummaryPrompt({ ...base, language: 'Danish' }, now)
    expect(inDanish).toMatch(/^Write in: Danish$/m)
    expect(inDanish.split('\n').slice(0, 4)).toEqual([
      'Channel: ops',
      'Listener: Carol',
      'Time now: 09:06:00 UTC',
      'Write in: Danish',
    ])

    expect(buildSummaryPrompt(base, now)).not.toMatch(/Write in/)
  })
})
