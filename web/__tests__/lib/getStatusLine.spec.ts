import { describe, expect, test } from 'vitest'

import { makeFloor, makeState } from '../helpers/makeState'
import { getStatusLine } from '@/lib/getStatusLine'
import { ConnectionStatus } from '@/constants/ConnectionStatus'
import { TalkPhase } from '@/constants/TalkPhase'

describe('getStatusLine', () => {
  test('a notice replaces everything else', () => {
    expect(getStatusLine(makeState({ notice: 'Time limit reached', talk: TalkPhase.LIVE }))).toBe(
      'Time limit reached',
    )
  })

  test('says what the connection is doing while offline', () => {
    expect(getStatusLine(makeState({ connection: ConnectionStatus.CONNECTING }))).toBe(
      'Connecting…',
    )
    expect(getStatusLine(makeState({ connection: ConnectionStatus.RECONNECTING }))).toBe(
      'Connection lost. Reconnecting…',
    )
  })

  test('describes each talk state', () => {
    expect(getStatusLine(makeState())).toBe('Channel clear')
    expect(getStatusLine(makeState({ talk: TalkPhase.REQUESTING }))).toBe('Asking for the channel…')
    expect(getStatusLine(makeState({ talk: TalkPhase.LIVE }))).toBe(
      'You are on air. Let go when you are done.',
    )
    expect(getStatusLine(makeState({ micReady: false }))).toBe(
      'Microphone blocked. You can listen, but not talk.',
    )
  })

  test('names whoever is talking', () => {
    expect(getStatusLine(makeState({ floor: makeFloor() }))).toBe('Bob is talking')
  })
})
