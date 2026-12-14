import { describe, expect, test } from 'vitest'

import { describeRecord } from '@/lib/describeRecord'
import { formatClock } from '@/lib/formatClock'
import { formatDay } from '@/lib/formatDay'
import type { ChannelRecord } from '@/types/record'

const empty: ChannelRecord = {
  channel: 'ops',
  from: null,
  to: null,
  speakers: [],
  language: null,
  summary: null,
  lines: [],
}

describe('describeRecord', () => {
  test('gives only the counts for an empty record', () => {
    expect(describeRecord(empty)).toBe('0 transmissions · 0 speakers')
  })

  test('gives the day, the hours covered and the counts', () => {
    const from = new Date(2026, 11, 14, 9, 12).getTime()
    const to = new Date(2026, 11, 14, 11, 23).getTime()
    const line = {
      id: 'a',
      speaker: 'Bob',
      startedAt: from,
      durationMs: 3_000,
      endReason: 'released',
      words: 'gate two',
      translated: false,
    } as ChannelRecord['lines'][number]
    const record = { ...empty, from, to, speakers: ['Bob'], lines: [line] }

    expect(describeRecord(record)).toBe(
      `${formatDay(from)}, ${formatClock(from)} – ${formatClock(to)} · 1 transmission · 1 speaker`,
    )
  })
})
