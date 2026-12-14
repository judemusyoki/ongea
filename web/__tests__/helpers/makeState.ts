import { createInitialState } from '@/lib/createInitialState'
import type { Transmission } from '@ongea/shared/types'
import type { Floor, State } from '@/types/state'
import { ReleaseReason } from '@ongea/shared/constants/ReleaseReason'
import { ConnectionStatus } from '@/constants/ConnectionStatus'
import { Screen } from '@/constants/Screen'

/** A joined, online, mic-ready state for "alice" on "ops", with anything in `patch` overriding it. */
export const makeState = (patch: Partial<State> = {}): State => ({
  ...createInitialState(),
  screen: Screen.CHANNEL,
  connection: ConnectionStatus.ONLINE,
  userId: 'alice-id',
  name: 'Alice',
  channel: 'ops',
  micReady: true,
  members: [
    { id: 'alice-id', name: 'Alice' },
    { id: 'bob-id', name: 'Bob' },
  ],
  ...patch,
})

export const makeFloor = (patch: Partial<Floor> = {}): Floor => ({
  holder: { id: 'bob-id', name: 'Bob' },
  transmissionId: 'tx-live',
  startedAt: Date.now(),
  receivedAt: Date.now(),
  mine: false,
  ...patch,
})

export const makeTransmission = (patch: Partial<Transmission> = {}): Transmission => ({
  id: 'tx-1',
  channel: 'ops',
  speaker: { id: 'bob-id', name: 'Bob' },
  startedAt: Date.UTC(2026, 0, 1, 9, 5, 7),
  durationMs: 3_200,
  endReason: ReleaseReason.RELEASED,
  transcript: 'gate two is clear',
  ...patch,
})
