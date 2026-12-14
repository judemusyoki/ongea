import { describe, expect, test } from 'vitest'

import { makeState, makeTransmission } from '../helpers/makeState'
import { buildRecord } from '@/lib/buildRecord'
import { formatClock } from '@/lib/formatClock'
import { formatRecord } from '@/lib/formatRecord'
import { Language } from '@ongea/shared/constants/Language'
import { ReleaseReason } from '@ongea/shared/constants/ReleaseReason'
import { SummaryStatus } from '@/constants/SummaryStatus'

const at = new Date(2026, 11, 14, 9, 12).getTime()

const log = [
  makeTransmission({ id: 'a', startedAt: at, durationMs: 3_200, transcript: 'gate two is clear' }),
  makeTransmission({
    id: 'b',
    startedAt: at + 60_000,
    durationMs: 30_000,
    transcript: null,
    endReason: ReleaseReason.TIMEOUT,
  }),
]

describe('formatRecord', () => {
  test('writes a heading, then one line per transmission', () => {
    const text = formatRecord(buildRecord(makeState({ log }), null))
    const lines = text.split('\n')

    expect(lines[0]).toBe('Ongea Sasa · channel ops')
    expect(lines[1]).toContain('2 transmissions · 1 speaker')
    expect(lines[2]).toBe('Speakers: Bob')
    expect(text).toContain(`Transcript\n[${formatClock(at)}] Bob (3 s): gate two is clear\n`)
    expect(text).toContain('Bob (30 s, cut off at limit): (Voice only, no transcript)')
    expect(text.endsWith('\n')).toBe(true)
    expect(text).not.toContain('Summary')
  })

  test('puts the brief between the heading and the transcript', () => {
    const summary = {
      status: SummaryStatus.DONE,
      text: 'Gate two is clear.',
      count: 2,
      error: null,
    }
    const text = formatRecord(buildRecord(makeState({ log, summary }), null))

    expect(text).toContain(
      '\n\nSummary of the whole conversation\nGate two is clear.\n\nTranscript\n',
    )
  })

  test('names the reading language and marks translated lines', () => {
    const state = makeState({
      log,
      language: Language.SWAHILI,
      translations: { a: 'lango la pili liko wazi' },
    })
    const text = formatRecord(buildRecord(state, null))

    expect(text).toContain('Read in Swahili; translated lines are marked.')
    expect(text).toContain('Bob (3 s, translated): lango la pili liko wazi')
  })
})
