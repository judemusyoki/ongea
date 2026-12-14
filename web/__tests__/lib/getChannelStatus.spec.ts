import { describe, expect, test } from 'vitest'

import { makeFloor, makeState } from '../helpers/makeState'
import { getChannelStatus } from '@/lib/getChannelStatus'
import { ConnectionStatus } from '@/constants/ConnectionStatus'
import { TalkPhase } from '@/constants/TalkPhase'

describe('getChannelStatus', () => {
  test('invites a press when the channel is clear', () => {
    expect(getChannelStatus(makeState())).toEqual({
      headline: 'Channel clear',
      detail: 'Hold the button to talk to everyone.',
      alert: false,
    })
  })

  test('says what the connection is doing while offline', () => {
    expect(getChannelStatus(makeState({ connection: ConnectionStatus.CONNECTING }))).toEqual({
      headline: 'Connecting…',
      detail: 'Reaching the channel.',
      alert: false,
    })
    expect(getChannelStatus(makeState({ connection: ConnectionStatus.RECONNECTING }))).toEqual({
      headline: 'Reconnecting…',
      detail: 'Connection lost. Trying again.',
      alert: false,
    })
  })

  test('describes asking for the channel and being on air', () => {
    expect(getChannelStatus(makeState({ talk: TalkPhase.REQUESTING }))).toMatchObject({
      headline: 'Asking for the channel…',
      detail: 'Keep holding.',
    })
    expect(getChannelStatus(makeState({ talk: TalkPhase.LIVE }))).toMatchObject({
      headline: 'You are on air',
      detail: 'Everyone hears you. Let go when you are done.',
    })
  })

  test('says so when the microphone is blocked', () => {
    expect(getChannelStatus(makeState({ micReady: false }))).toMatchObject({
      headline: 'Microphone blocked',
      detail: 'You can listen, but not talk.',
    })
  })

  test('names whoever is talking', () => {
    expect(getChannelStatus(makeState({ floor: makeFloor() }))).toEqual({
      headline: 'Bob is talking',
      detail: 'You are listening. The channel frees up when Bob lets go.',
      alert: false,
    })
  })

  test('a notice takes the second line and is flagged', () => {
    expect(getChannelStatus(makeState({ notice: 'Time limit reached' }))).toEqual({
      headline: 'Channel clear',
      detail: 'Time limit reached',
      alert: true,
    })
  })

  test('a press refused while someone is talking says to wait for them', () => {
    const state = makeState({ floor: makeFloor(), notice: 'Bob is talking' })
    expect(getChannelStatus(state)).toEqual({
      headline: 'Bob is talking',
      detail: 'Bob has the channel. Wait until they finish.',
      alert: true,
    })
  })
})
