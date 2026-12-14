import { describe, expect, test } from 'vitest'

import { createInitialState } from '@/lib/createInitialState'
import { Language } from '@ongea/shared/constants/Language'
import { ConnectionStatus } from '@/constants/ConnectionStatus'
import { Screen } from '@/constants/Screen'
import { SummaryStatus } from '@/constants/SummaryStatus'
import { Theme } from '@/constants/Theme'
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
    expect(state.translationsEnabled).toBe(false)
    expect(state.translations).toEqual({})
  })

  test('reads transcripts as spoken unless a language was chosen on this device', () => {
    expect(createInitialState().language).toBeNull()
    localStorage.setItem('ongea:language', 'da')
    expect(createInitialState().language).toBe(Language.DANISH)
  })

  test('uses the dark theme unless another was chosen on this device', () => {
    expect(createInitialState().theme).toBe(Theme.DARK)
    localStorage.setItem('ongea:theme', 'basic')
    expect(createInitialState().theme).toBe(Theme.BASIC)
  })

  test('returns a fresh object each time', () => {
    const first = createInitialState()
    first.members.push({ id: 'a', name: 'Alice' })
    expect(createInitialState().members).toEqual([])
  })
})
