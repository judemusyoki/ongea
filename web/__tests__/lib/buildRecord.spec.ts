import { describe, expect, test } from 'vitest'

import { makeState, makeTransmission } from '../helpers/makeState'
import { buildRecord } from '@/lib/buildRecord'
import { Language } from '@ongea/shared/constants/Language'
import { ReleaseReason } from '@ongea/shared/constants/ReleaseReason'
import { SummaryStatus } from '@/constants/SummaryStatus'

const ALICE = { id: 'alice-id', name: 'Alice' }

const log = [
  makeTransmission({ id: 'a', startedAt: 1_000, durationMs: 2_000, transcript: 'gate two' }),
  makeTransmission({ id: 'b', startedAt: 5_000, durationMs: 1_000, speaker: ALICE }),
  makeTransmission({
    id: 'c',
    startedAt: 9_000,
    durationMs: 4_000,
    transcript: null,
    endReason: ReleaseReason.TIMEOUT,
  }),
]

const done = { status: SummaryStatus.DONE, text: ' Gate two is clear.\n', count: 3, error: null }

describe('buildRecord', () => {
  test('is empty for a channel where nothing was said', () => {
    expect(buildRecord(makeState(), null)).toEqual({
      channel: 'ops',
      from: null,
      to: null,
      speakers: [],
      language: null,
      summary: null,
      lines: [],
    })
  })

  test('runs from the start of the first transmission to the end of the last', () => {
    const record = buildRecord(makeState({ log }), null)
    expect(record.from).toBe(1_000)
    expect(record.to).toBe(13_000)
  })

  test('lists each speaker once, in the order they first spoke, by name', () => {
    expect(buildRecord(makeState({ log }), null).speakers).toEqual(['Bob', 'Alice'])
  })

  test('has a line for every transmission, my own under my name', () => {
    const { lines } = buildRecord(makeState({ log }), null)
    expect(lines.map((line) => line.speaker)).toEqual(['Bob', 'Alice', 'Bob'])
    expect(lines[0]).toMatchObject({ id: 'a', words: 'gate two', translated: false })
    expect(lines[2]).toMatchObject({ words: null, endReason: ReleaseReason.TIMEOUT })
  })

  test('reads in my language where a translation has arrived', () => {
    const state = makeState({
      log,
      language: Language.SWAHILI,
      translations: { a: 'lango la pili', b: 'gate two is clear' },
    })
    const { lines, language } = buildRecord(state, null)
    expect(language).toBe(Language.SWAHILI)
    expect(lines[0]).toMatchObject({ words: 'lango la pili', translated: true })
    // Already in my language: it came back unchanged.
    expect(lines[1]).toMatchObject({ words: 'gate two is clear', translated: false })
  })

  test('leaves translations out when reading as spoken', () => {
    const state = makeState({ log, translations: { a: 'lango la pili' } })
    expect(buildRecord(state, null).lines[0]).toMatchObject({ words: 'gate two' })
  })

  test('carries the finished brief and where it starts', () => {
    expect(buildRecord(makeState({ log, summary: done }), null).summary).toEqual({
      text: 'Gate two is clear.',
      since: null,
    })
    expect(buildRecord(makeState({ log, summary: done }), 4_000).summary?.since).toBe(4_000)
    // "Before you joined" starts at nothing, which is the whole conversation.
    expect(buildRecord(makeState({ log, summary: done }), 0).summary?.since).toBeNull()
  })

  test('leaves out a brief that is still arriving, failed or empty', () => {
    const summaries = [
      { ...done, status: SummaryStatus.STREAMING },
      { ...done, status: SummaryStatus.ERROR, error: 'busy' },
      { ...done, text: '' },
    ]
    for (const summary of summaries) {
      expect(buildRecord(makeState({ log, summary }), null).summary).toBeNull()
    }
  })
})
