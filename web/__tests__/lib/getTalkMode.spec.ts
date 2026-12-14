import { describe, expect, test } from 'vitest'

import { makeFloor, makeState } from '../helpers/makeState'
import { getTalkMode } from '@/lib/getTalkMode'
import { ConnectionStatus } from '@/constants/ConnectionStatus'
import { TalkMode } from '@/constants/TalkMode'
import { TalkPhase } from '@/constants/TalkPhase'

describe('getTalkMode', () => {
  test('is idle when online with a mic and nobody talking', () => {
    expect(getTalkMode(makeState())).toBe(TalkMode.IDLE)
  })

  test('is offline while connecting or reconnecting, whatever else is true', () => {
    expect(getTalkMode(makeState({ connection: ConnectionStatus.CONNECTING }))).toBe(
      TalkMode.OFFLINE,
    )
    expect(
      getTalkMode(makeState({ connection: ConnectionStatus.RECONNECTING, talk: TalkPhase.LIVE })),
    ).toBe(TalkMode.OFFLINE)
  })

  test('is live while sending and while the mic is closing', () => {
    expect(getTalkMode(makeState({ talk: TalkPhase.LIVE }))).toBe(TalkMode.LIVE)
    expect(getTalkMode(makeState({ talk: TalkPhase.CLOSING }))).toBe(TalkMode.LIVE)
  })

  test('is requesting while waiting for the floor', () => {
    expect(getTalkMode(makeState({ talk: TalkPhase.REQUESTING }))).toBe(TalkMode.REQUESTING)
  })

  test('is receiving when someone else holds the floor', () => {
    expect(getTalkMode(makeState({ floor: makeFloor() }))).toBe(TalkMode.RECEIVING)
  })

  test('is "no mic" when the microphone was refused', () => {
    expect(getTalkMode(makeState({ micReady: false }))).toBe(TalkMode.NO_MIC)
  })
})
