import { describe, expect, test } from 'vitest'

import { createInitialState } from '@/lib/createInitialState'
import { ConnectionStatus } from '@/constants/ConnectionStatus'
import { Screen } from '@/constants/Screen'
import { SummaryStatus } from '@/constants/SummaryStatus'
import { TalkPhase } from '@/constants/TalkPhase'

describe('createInitialState', () => {
  test('starts on the join screen with nothing connected', () => {
    const state = createInitialState()
    expect(state.screen).toBe(Screen.JOIN)
    expect(state.connection).toBe(ConnectionStatus.CONNECTING)
    expect(state.talk).toBe(TalkPhase.IDLE)
    expect(state.summary.status).toBe(SummaryStatus.IDLE)
    expect(state.members).toEqual([])
    expect(state.log).toEqual([])
    expect(state.transcribing).toEqual([])
    expect(state.floor).toBeNull()
  })

  test('returns a fresh object each time', () => {
    const first = createInitialState()
    first.members.push({ id: 'a', name: 'Alice' })
    expect(createInitialState().members).toEqual([])
  })
})
