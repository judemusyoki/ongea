import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { makeTransmission } from '../helpers/makeState'

const mocks = vi.hoisted(() => {
  class FakeAudioEngine {
    onFrame: ((frame: ArrayBuffer) => void) | null = null
    start = vi.fn().mockResolvedValue(undefined)
    enableMic = vi.fn().mockResolvedValue(true)
    setCapturing = vi.fn()
    play = vi.fn()
    tone = vi.fn()
    readLevel = vi.fn(() => 0)
    releaseMic = vi.fn()
  }

  class FakeDictation {
    static instances: FakeDictation[] = []
    onText: (text: string) => void
    stop = vi.fn().mockResolvedValue('gate two is clear')
    abort = vi.fn()

    constructor(onText: (text: string) => void) {
      this.onText = onText
      FakeDictation.instances.push(this)
    }
  }

  return { FakeAudioEngine, FakeDictation, isDictationSupported: vi.fn(() => false) }
})

vi.mock('@/audio/AudioEngine', () => ({ AudioEngine: mocks.FakeAudioEngine }))
vi.mock('@/audio/Dictation', () => ({ Dictation: mocks.FakeDictation }))
vi.mock('@/lib/isDictationSupported', () => ({ isDictationSupported: mocks.isDictationSupported }))

import { OngeaStore } from '@/store/OngeaStore'
import type { ClientMessage, ServerMessage } from '@ongea/shared/types'
import { AUDIO } from '@ongea/shared/constants/Audio'
import { ErrorCode } from '@ongea/shared/constants/ErrorCode'
import { Language } from '@ongea/shared/constants/Language'
import { ReleaseReason } from '@ongea/shared/constants/ReleaseReason'
import { TranscriptionSource } from '@ongea/shared/constants/TranscriptionSource'
import { ConnectionStatus } from '@/constants/ConnectionStatus'
import { Screen } from '@/constants/Screen'
import { SummaryStatus } from '@/constants/SummaryStatus'
import { TalkPhase } from '@/constants/TalkPhase'
import { Theme } from '@/constants/Theme'
import { Tone } from '@/constants/Tone'

/** Stands in for the browser's WebSocket: records what is sent and lets a test play the server. */
class FakeSocket {
  static readonly OPEN = 1
  static instances: FakeSocket[] = []

  readonly url: string
  readyState = FakeSocket.OPEN
  binaryType = ''
  sent: (string | ArrayBuffer)[] = []
  onmessage: ((event: { data: unknown }) => void) | null = null
  onclose: (() => void) | null = null

  constructor(url: string) {
    this.url = url
    FakeSocket.instances.push(this)
  }

  send(data: string | ArrayBuffer): void {
    this.sent.push(data)
  }

  close(): void {
    this.readyState = 3
  }

  /** The server sends a control message. */
  receive(message: ServerMessage): void {
    this.onmessage?.({ data: JSON.stringify(message) })
  }

  /** The connection drops. */
  drop(): void {
    this.readyState = 3
    this.onclose?.()
  }

  messages(): ClientMessage[] {
    return this.sent
      .filter((data) => typeof data === 'string')
      .map((data) => JSON.parse(data) as ClientMessage)
  }

  frames(): ArrayBuffer[] {
    return this.sent.filter((data) => typeof data !== 'string')
  }
}

const ALICE = { id: 'alice-id', name: 'Alice' }
const BOB = { id: 'bob-id', name: 'Bob' }

const lastSocket = (): FakeSocket => FakeSocket.instances.at(-1)!
const audioOf = (store: OngeaStore) =>
  store.audio as unknown as InstanceType<typeof mocks.FakeAudioEngine>

const welcome = (patch: Partial<Extract<ServerMessage, { type: 'welcome' }>> = {}) =>
  ({
    type: 'welcome',
    userId: ALICE.id,
    audio: AUDIO,
    maxTalkMs: 20_000,
    transcription: TranscriptionSource.SERVER,
    summaries: true,
    translations: false,
    ...patch,
  }) satisfies ServerMessage

const joined = (patch: Partial<Extract<ServerMessage, { type: 'joined' }>> = {}) =>
  ({
    type: 'joined',
    channel: 'ops',
    members: [ALICE, BOB],
    floor: null,
    history: [],
    ...patch,
  }) satisfies ServerMessage

type Setup = {
  welcome?: Parameters<typeof welcome>[0]
  joined?: Parameters<typeof joined>[0]
}

/** A store that has joined "ops" as Alice and heard back from the server. */
const joinChannel = async (setup: Setup = {}) => {
  const store = new OngeaStore()
  await store.join('Alice', 'ops')
  const socket = lastSocket()
  socket.receive(welcome(setup.welcome))
  socket.receive(joined(setup.joined))
  return { store, socket, audio: audioOf(store) }
}

/** Joined, with the floor granted to Alice. */
const goLive = async (setup: Setup = {}) => {
  const joinedUp = await joinChannel(setup)
  joinedUp.store.press()
  joinedUp.socket.receive({ type: 'floor_granted', transmissionId: 'tx-1', startedAt: 1_000 })
  return joinedUp
}

const flush = () => vi.advanceTimersByTimeAsync(0)

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('WebSocket', FakeSocket)
  vi.spyOn(Math, 'random').mockReturnValue(0)
  FakeSocket.instances = []
  mocks.FakeDictation.instances = []
  mocks.isDictationSupported.mockReturnValue(false)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('OngeaStore', () => {
  describe('join', () => {
    test.each([
      ['an empty name', '   ', 'ops', 'Enter a name of up to 32 characters.'],
      ['a name that is too long', 'a'.repeat(33), 'ops', 'Enter a name of up to 32 characters.'],
      ['a channel with nothing usable in it', 'Alice', '!!!', 'Channel names use'],
      ['a channel that starts with a hyphen', 'Alice', '-ops', 'Channel names use'],
    ])('refuses %s without connecting', async (_case, name, channel, error) => {
      const store = new OngeaStore()
      await store.join(name, channel)
      expect(store.getSnapshot().joinError).toContain(error)
      expect(store.getSnapshot().screen).toBe(Screen.JOIN)
      expect(FakeSocket.instances).toHaveLength(0)
    })

    test('moves to the channel screen, unlocks audio and connects', async () => {
      const store = new OngeaStore()
      await store.join('  Alice   Smith ', 'Night Shift')

      const state = store.getSnapshot()
      expect(state.screen).toBe(Screen.CHANNEL)
      expect(state.name).toBe('Alice Smith')
      expect(state.channel).toBe('night-shift')
      expect(state.connection).toBe(ConnectionStatus.CONNECTING)
      expect(state.micReady).toBe(true)
      expect(audioOf(store).start).toHaveBeenCalledTimes(1)
      expect(lastSocket().url).toBe(`ws://${location.host}/ws`)
      expect(lastSocket().binaryType).toBe('arraybuffer')
    })

    test('carries on without a mic when it is refused', async () => {
      const store = new OngeaStore()
      audioOf(store).enableMic.mockResolvedValue(false)
      await store.join('Alice', 'ops')
      expect(store.getSnapshot().micReady).toBe(false)
      expect(FakeSocket.instances).toHaveLength(1)
    })

    test('does not connect if they left while the mic prompt was open', async () => {
      const store = new OngeaStore()
      let answer: (ready: boolean) => void = () => {}
      audioOf(store).enableMic.mockReturnValue(
        new Promise<boolean>((resolve) => (answer = resolve)),
      )

      const joining = store.join('Alice', 'ops')
      await flush()
      store.leave()
      answer(true)
      await joining

      expect(FakeSocket.instances).toHaveLength(0)
      expect(store.getSnapshot().screen).toBe(Screen.JOIN)
    })

    test('answers the welcome with a join, and takes its settings', async () => {
      const store = new OngeaStore()
      await store.join('Alice', 'ops')
      lastSocket().receive(welcome({ transcription: TranscriptionSource.CLIENT, summaries: false }))

      expect(lastSocket().messages()).toEqual([{ type: 'join', name: 'Alice', channel: 'ops' }])
      const state = store.getSnapshot()
      expect(state.userId).toBe('alice-id')
      expect(state.maxTalkMs).toBe(20_000)
      expect(state.summariesEnabled).toBe(false)
      expect(state.translationsEnabled).toBe(false)
      expect(state.clientTranscribes).toBe(true)
    })

    test('goes online with the members, the log and the channel in the address', async () => {
      const history = [makeTransmission()]
      const { store } = await joinChannel({ joined: { history } })

      const state = store.getSnapshot()
      expect(state.connection).toBe(ConnectionStatus.ONLINE)
      expect(state.members).toEqual([ALICE, BOB])
      expect(state.log).toEqual(history)
      expect(state.floor).toBeNull()
      expect(location.hash).toBe('#ops')
    })

    test('shows who is already talking', async () => {
      const floor = { holder: BOB, transmissionId: 'tx-9', startedAt: 5_000 }
      const { store } = await joinChannel({ joined: { floor } })
      expect(store.getSnapshot().floor).toMatchObject({ ...floor, mine: false })
    })

    test('counts what was logged since this browser last saw the channel', async () => {
      localStorage.setItem('ongea:seen:ops', '2000')
      const history = [
        makeTransmission({ id: 'a', startedAt: 1_000 }),
        makeTransmission({ id: 'b', startedAt: 3_000 }),
        makeTransmission({ id: 'c', startedAt: 4_000 }),
      ]
      const { store } = await joinChannel({ joined: { history } })
      expect(store.getSnapshot().missed).toEqual({ since: 2_000, count: 2 })
    })

    test('has nothing missed when everything was seen', async () => {
      localStorage.setItem('ongea:seen:ops', '9000')
      const { store } = await joinChannel({
        joined: { history: [makeTransmission({ startedAt: 1_000 })] },
      })
      expect(store.getSnapshot().missed).toBeNull()
    })

    test('an invalid join sends them back to the join screen with the reason', async () => {
      const store = new OngeaStore()
      await store.join('Alice', 'ops')
      const socket = lastSocket()
      socket.receive(welcome())
      socket.receive({ type: 'error', code: ErrorCode.INVALID_JOIN, message: 'Channel is full.' })

      expect(store.getSnapshot().screen).toBe(Screen.JOIN)
      expect(store.getSnapshot().joinError).toBe('Channel is full.')
      expect(socket.readyState).toBe(3)
    })
  })

  describe('subscribe', () => {
    test('tells listeners about every change until they unsubscribe', async () => {
      const { store, socket } = await joinChannel()
      const listener = vi.fn()
      const unsubscribe = store.subscribe(listener)

      socket.receive({ type: 'presence', members: [ALICE] })
      expect(listener).toHaveBeenCalledTimes(1)
      expect(store.getSnapshot().members).toEqual([ALICE])

      unsubscribe()
      socket.receive({ type: 'presence', members: [ALICE, BOB] })
      expect(listener).toHaveBeenCalledTimes(1)
    })

    test('hands out a new snapshot object on each change', async () => {
      const { store, socket } = await joinChannel()
      const before = store.getSnapshot()
      socket.receive({ type: 'presence', members: [ALICE] })
      expect(store.getSnapshot()).not.toBe(before)
    })
  })

  describe('talking', () => {
    test('pressing asks for the floor and starts capturing', async () => {
      const { store, socket, audio } = await joinChannel()
      store.press()

      expect(store.getSnapshot().talk).toBe(TalkPhase.REQUESTING)
      expect(socket.messages().at(-1)).toEqual({ type: 'ptt_down' })
      expect(audio.setCapturing).toHaveBeenLastCalledWith(true)
    })

    test('pressing does nothing without a mic, while offline, or mid-transmission', async () => {
      const noMic = new OngeaStore()
      audioOf(noMic).enableMic.mockResolvedValue(false)
      await noMic.join('Alice', 'ops')
      lastSocket().receive(welcome())
      lastSocket().receive(joined())
      noMic.press()
      expect(noMic.getSnapshot().talk).toBe(TalkPhase.IDLE)

      const offline = new OngeaStore()
      await offline.join('Alice', 'ops')
      offline.press()
      expect(offline.getSnapshot().talk).toBe(TalkPhase.IDLE)

      const { store, socket } = await joinChannel()
      store.press()
      store.press()
      expect(socket.messages().filter((m) => m.type === 'ptt_down')).toHaveLength(1)
    })

    test('holds audio until the floor is granted, then sends it in order', async () => {
      const { store, socket, audio } = await joinChannel()
      const [first, second, third] = [new ArrayBuffer(4), new ArrayBuffer(8), new ArrayBuffer(12)]

      store.press()
      audio.onFrame?.(first)
      audio.onFrame?.(second)
      expect(socket.frames()).toHaveLength(0)

      socket.receive({ type: 'floor_granted', transmissionId: 'tx-1', startedAt: 1_000 })
      expect(socket.frames()).toEqual([first, second])

      audio.onFrame?.(third)
      expect(socket.frames()).toEqual([first, second, third])
    })

    test('keeps at most a second of audio while waiting', async () => {
      const { store, socket, audio } = await joinChannel()
      store.press()
      for (let i = 0; i < 40; i += 1) audio.onFrame?.(new ArrayBuffer(2))
      socket.receive({ type: 'floor_granted', transmissionId: 'tx-1', startedAt: 1_000 })
      expect(socket.frames()).toHaveLength(25)
    })

    test('drops audio that arrives when not talking', async () => {
      const { socket, audio } = await joinChannel()
      audio.onFrame?.(new ArrayBuffer(4))
      expect(socket.frames()).toHaveLength(0)
    })

    test('a grant puts me on air', async () => {
      const { store, audio } = await goLive()
      const state = store.getSnapshot()
      expect(state.talk).toBe(TalkPhase.LIVE)
      expect(state.floor).toMatchObject({
        holder: ALICE,
        transmissionId: 'tx-1',
        startedAt: 1_000,
        mine: true,
      })
      expect(audio.tone).toHaveBeenCalledWith(Tone.GRANTED)
    })

    test('a grant nobody asked for is ignored', async () => {
      const { store, socket } = await joinChannel()
      socket.receive({ type: 'floor_granted', transmissionId: 'tx-1', startedAt: 1_000 })
      expect(store.getSnapshot().talk).toBe(TalkPhase.IDLE)
      expect(store.getSnapshot().floor).toBeNull()
    })

    test('a denial stops capture, sounds the tone and shows who has the floor for a moment', async () => {
      const { store, socket, audio } = await joinChannel()
      store.press()
      socket.receive({ type: 'floor_denied', holder: BOB })

      expect(store.getSnapshot().talk).toBe(TalkPhase.IDLE)
      expect(store.getSnapshot().notice).toBe('Bob is talking')
      expect(audio.setCapturing).toHaveBeenLastCalledWith(false)
      expect(audio.tone).toHaveBeenCalledWith(Tone.DENIED)

      vi.advanceTimersByTime(3_000)
      expect(store.getSnapshot().notice).toBeNull()
    })

    test('"Bob is talking" goes the moment Bob lets go', async () => {
      const { store, socket } = await joinChannel()
      socket.receive({ type: 'floor_taken', holder: BOB, transmissionId: 'tx-9', startedAt: 500 })
      store.press()
      socket.receive({ type: 'floor_denied', holder: BOB })
      expect(store.getSnapshot().notice).toBe('Bob is talking')

      socket.receive({
        type: 'floor_released',
        transmissionId: 'tx-9',
        reason: ReleaseReason.RELEASED,
        durationMs: 1_000,
        logged: true,
      })
      expect(store.getSnapshot().notice).toBeNull()

      // Its timer went with it, so it cannot wipe a notice that comes later.
      socket.receive({ type: 'error', code: ErrorCode.BAD_MESSAGE, message: 'Something else' })
      vi.advanceTimersByTime(2_000)
      expect(store.getSnapshot().notice).toBe('Something else')
    })

    test('any other notice stays its full time when someone lets go', async () => {
      const { store, socket } = await joinChannel()
      socket.receive({ type: 'floor_taken', holder: BOB, transmissionId: 'tx-9', startedAt: 500 })
      socket.receive({ type: 'error', code: ErrorCode.BAD_MESSAGE, message: 'Something else' })

      socket.receive({
        type: 'floor_released',
        transmissionId: 'tx-9',
        reason: ReleaseReason.RELEASED,
        durationMs: 1_000,
        logged: true,
      })
      expect(store.getSnapshot().notice).toBe('Something else')
    })

    test('a refusal replaced by another notice is no longer cleared by a release', async () => {
      const { store, socket } = await joinChannel()
      socket.receive({ type: 'floor_taken', holder: BOB, transmissionId: 'tx-9', startedAt: 500 })
      store.press()
      socket.receive({ type: 'floor_denied', holder: BOB })
      socket.receive({ type: 'error', code: ErrorCode.BAD_MESSAGE, message: 'Something else' })

      socket.receive({
        type: 'floor_released',
        transmissionId: 'tx-9',
        reason: ReleaseReason.RELEASED,
        durationMs: 1_000,
        logged: true,
      })
      expect(store.getSnapshot().notice).toBe('Something else')
    })

    test('letting go before the answer calls the request off', async () => {
      const { store, socket, audio } = await joinChannel()
      store.press()
      store.release()

      expect(socket.messages().at(-1)).toEqual({ type: 'ptt_up' })
      expect(store.getSnapshot().talk).toBe(TalkPhase.IDLE)
      expect(audio.setCapturing).toHaveBeenLastCalledWith(false)
    })

    test('letting go on air keeps the mic open briefly, then gives the floor back', async () => {
      const { store, socket, audio } = await goLive()
      store.release()

      expect(store.getSnapshot().talk).toBe(TalkPhase.CLOSING)
      expect(socket.messages().at(-1)).toEqual({ type: 'ptt_down' })
      expect(audio.setCapturing).toHaveBeenLastCalledWith(true)

      vi.advanceTimersByTime(150)
      expect(socket.messages().at(-1)).toEqual({ type: 'ptt_up' })
      expect(audio.setCapturing).toHaveBeenLastCalledWith(false)
    })

    test('releasing when not talking does nothing', async () => {
      const { store, socket } = await joinChannel()
      store.release()
      expect(socket.messages().some((m) => m.type === 'ptt_up')).toBe(false)
    })

    test('my transmission is logged when the server releases the floor', async () => {
      const { store, socket } = await goLive()
      store.release()
      vi.advanceTimersByTime(150)
      socket.receive({
        type: 'floor_released',
        transmissionId: 'tx-1',
        reason: ReleaseReason.RELEASED,
        durationMs: 2_500,
        logged: true,
      })

      const state = store.getSnapshot()
      expect(state.talk).toBe(TalkPhase.IDLE)
      expect(state.floor).toBeNull()
      expect(state.log).toEqual([
        {
          id: 'tx-1',
          channel: 'ops',
          speaker: ALICE,
          startedAt: 1_000,
          durationMs: 2_500,
          endReason: ReleaseReason.RELEASED,
          transcript: null,
        },
      ])
      expect(localStorage.getItem('ongea:seen:ops')).toBe('1000')
    })

    test('a tap that carried no audio is not logged', async () => {
      const { store, socket } = await goLive()
      socket.receive({
        type: 'floor_released',
        transmissionId: 'tx-1',
        reason: ReleaseReason.RELEASED,
        durationMs: 0,
        logged: false,
      })
      expect(store.getSnapshot().log).toEqual([])
      expect(store.getSnapshot().floor).toBeNull()
    })

    test('the time limit stops me sending and says why', async () => {
      const { store, socket, audio } = await goLive()
      socket.receive({
        type: 'floor_released',
        transmissionId: 'tx-1',
        reason: ReleaseReason.TIMEOUT,
        durationMs: 20_000,
        logged: true,
      })

      expect(socket.messages().at(-1)).toEqual({ type: 'ptt_up' })
      expect(audio.setCapturing).toHaveBeenLastCalledWith(false)
      expect(store.getSnapshot().talk).toBe(TalkPhase.IDLE)
      expect(store.getSnapshot().notice).toBe('Time limit reached')
    })

    test('a release for some other transmission is ignored', async () => {
      const { store, socket } = await goLive()
      socket.receive({
        type: 'floor_released',
        transmissionId: 'tx-other',
        reason: ReleaseReason.RELEASED,
        durationMs: 1_000,
        logged: true,
      })
      expect(store.getSnapshot().talk).toBe(TalkPhase.LIVE)
      expect(store.getSnapshot().log).toEqual([])
    })
  })

  describe('listening', () => {
    test('shows who took the floor and plays their audio', async () => {
      const { store, socket, audio } = await joinChannel()
      socket.receive({ type: 'floor_taken', holder: BOB, transmissionId: 'tx-2', startedAt: 7_000 })
      expect(store.getSnapshot().floor).toMatchObject({ holder: BOB, mine: false })

      const frame = new ArrayBuffer(16)
      socket.onmessage?.({ data: frame })
      expect(audio.play).toHaveBeenCalledWith(frame)
    })

    test('logs their transmission, sounds the roger tone and marks it seen', async () => {
      const { store, socket, audio } = await joinChannel()
      socket.receive({ type: 'floor_taken', holder: BOB, transmissionId: 'tx-2', startedAt: 7_000 })
      socket.receive({
        type: 'floor_released',
        transmissionId: 'tx-2',
        reason: ReleaseReason.RELEASED,
        durationMs: 1_800,
        logged: true,
      })

      expect(store.getSnapshot().floor).toBeNull()
      expect(store.getSnapshot().log).toHaveLength(1)
      expect(store.getSnapshot().log[0]).toMatchObject({ id: 'tx-2', speaker: BOB })
      expect(audio.tone).toHaveBeenCalledWith(Tone.ROGER)
      expect(localStorage.getItem('ongea:seen:ops')).toBe('7000')
    })

    test('does not mark it seen while older missed ones are waiting', async () => {
      const { store, socket } = await joinChannel({
        joined: { history: [makeTransmission({ startedAt: 1_000 })] },
      })
      expect(store.getSnapshot().missed).toEqual({ since: 0, count: 1 })

      socket.receive({ type: 'floor_taken', holder: BOB, transmissionId: 'tx-2', startedAt: 7_000 })
      socket.receive({
        type: 'floor_released',
        transmissionId: 'tx-2',
        reason: ReleaseReason.RELEASED,
        durationMs: 1_800,
        logged: true,
      })
      expect(localStorage.getItem('ongea:seen:ops')).toBeNull()
    })

    test('fills in a transcript when it arrives', async () => {
      const history = [
        makeTransmission({ id: 'a', transcript: null }),
        makeTransmission({ id: 'b' }),
      ]
      const { store, socket } = await joinChannel({ joined: { history } })
      socket.receive({
        type: 'transcript',
        transmissionId: 'a',
        speaker: BOB,
        startedAt: 1_000,
        text: 'copy that',
      })
      expect(store.getSnapshot().log.map((t) => t.transcript)).toEqual([
        'copy that',
        'gate two is clear',
      ])
    })

    test('shows any other server error as a notice', async () => {
      const { store, socket } = await joinChannel()
      socket.receive({ type: 'error', code: ErrorCode.BAD_MESSAGE, message: 'Bad message.' })
      expect(store.getSnapshot().notice).toBe('Bad message.')
      expect(store.getSnapshot().screen).toBe(Screen.CHANNEL)
    })
  })

  describe('waiting for a transcript', () => {
    const bobTalks = (socket: FakeSocket, logged = true) => {
      socket.receive({ type: 'floor_taken', holder: BOB, transmissionId: 'tx-2', startedAt: 7_000 })
      socket.receive({
        type: 'floor_released',
        transmissionId: 'tx-2',
        reason: ReleaseReason.RELEASED,
        durationMs: 1_800,
        logged,
      })
    }

    test('marks a logged transmission as transcribing until its transcript arrives', async () => {
      const { store, socket } = await joinChannel()
      bobTalks(socket)
      expect(store.getSnapshot().transcribing).toEqual(['tx-2'])

      socket.receive({
        type: 'transcript',
        transmissionId: 'tx-2',
        speaker: BOB,
        startedAt: 7_000,
        text: 'copy that',
      })
      expect(store.getSnapshot().transcribing).toEqual([])
      expect(store.getSnapshot().log[0]!.transcript).toBe('copy that')
    })

    test('marks my own transmissions too', async () => {
      const { store, socket } = await goLive()
      socket.receive({
        type: 'floor_released',
        transmissionId: 'tx-1',
        reason: ReleaseReason.TIMEOUT,
        durationMs: 20_000,
        logged: true,
      })
      expect(store.getSnapshot().transcribing).toEqual(['tx-1'])
      expect(store.getSnapshot().log).toHaveLength(1)
    })

    test('gives the server twelve seconds, then shows the entry as voice only', async () => {
      const { store, socket } = await joinChannel()
      bobTalks(socket)

      vi.advanceTimersByTime(11_999)
      expect(store.getSnapshot().transcribing).toEqual(['tx-2'])
      vi.advanceTimersByTime(1)
      expect(store.getSnapshot().transcribing).toEqual([])
    })

    test("gives the speaker's browser three seconds when the server does not transcribe", async () => {
      const { store, socket } = await joinChannel({
        welcome: { transcription: TranscriptionSource.CLIENT },
      })
      bobTalks(socket)

      vi.advanceTimersByTime(2_999)
      expect(store.getSnapshot().transcribing).toEqual(['tx-2'])
      vi.advanceTimersByTime(1)
      expect(store.getSnapshot().transcribing).toEqual([])
    })

    test('giving up on one entry leaves a later one waiting', async () => {
      const { store, socket } = await joinChannel()
      bobTalks(socket)
      vi.advanceTimersByTime(6_000)
      socket.receive({ type: 'floor_taken', holder: BOB, transmissionId: 'tx-3', startedAt: 9_000 })
      socket.receive({
        type: 'floor_released',
        transmissionId: 'tx-3',
        reason: ReleaseReason.RELEASED,
        durationMs: 900,
        logged: true,
      })
      expect(store.getSnapshot().transcribing).toEqual(['tx-2', 'tx-3'])

      vi.advanceTimersByTime(6_000)
      expect(store.getSnapshot().transcribing).toEqual(['tx-3'])
    })

    test('a tap that was not logged is not waited for', async () => {
      const { store, socket } = await joinChannel()
      bobTalks(socket, false)
      expect(store.getSnapshot().transcribing).toEqual([])
    })
  })

  describe('dictation', () => {
    const clientSide: Setup = { welcome: { transcription: TranscriptionSource.CLIENT } }

    test('listens while I talk, shows the caption and sends the transcript afterwards', async () => {
      mocks.isDictationSupported.mockReturnValue(true)
      const { store, socket } = await goLive(clientSide)
      const dictation = mocks.FakeDictation.instances[0]!

      dictation.onText('gate two')
      expect(store.getSnapshot().caption).toBe('gate two')

      store.release()
      vi.advanceTimersByTime(150)
      expect(dictation.stop).toHaveBeenCalledTimes(1)

      socket.receive({
        type: 'floor_released',
        transmissionId: 'tx-1',
        reason: ReleaseReason.RELEASED,
        durationMs: 2_000,
        logged: true,
      })
      await flush()

      expect(socket.messages().at(-1)).toEqual({
        type: 'client_transcript',
        transmissionId: 'tx-1',
        text: 'gate two is clear',
      })
      expect(store.getSnapshot().caption).toBe('')
    })

    test('sends nothing when nothing was heard', async () => {
      mocks.isDictationSupported.mockReturnValue(true)
      const { store, socket } = await goLive(clientSide)
      mocks.FakeDictation.instances[0]!.stop.mockResolvedValue('')

      store.release()
      vi.advanceTimersByTime(150)
      socket.receive({
        type: 'floor_released',
        transmissionId: 'tx-1',
        reason: ReleaseReason.RELEASED,
        durationMs: 2_000,
        logged: true,
      })
      await flush()

      expect(socket.messages().some((m) => m.type === 'client_transcript')).toBe(false)
    })

    test('is abandoned when the floor is denied', async () => {
      mocks.isDictationSupported.mockReturnValue(true)
      const { store, socket } = await joinChannel(clientSide)
      store.press()
      socket.receive({ type: 'floor_denied', holder: BOB })
      expect(mocks.FakeDictation.instances[0]!.abort).toHaveBeenCalledTimes(1)
    })

    test('does not start when the server transcribes, or the browser cannot', async () => {
      mocks.isDictationSupported.mockReturnValue(true)
      await goLive()
      expect(mocks.FakeDictation.instances).toHaveLength(0)

      mocks.isDictationSupported.mockReturnValue(false)
      await goLive(clientSide)
      expect(mocks.FakeDictation.instances).toHaveLength(0)
    })
  })

  describe('reading language', () => {
    const TRANSLATING = { welcome: { translations: true } }
    const translation = (transmissionId: string, language: Language, text: string) =>
      ({ type: 'translation', transmissionId, language, text }) satisfies ServerMessage

    test('starts as spoken, and learns from the welcome whether the server translates', async () => {
      const { store } = await joinChannel(TRANSLATING)
      expect(store.getSnapshot().translationsEnabled).toBe(true)
      expect(store.getSnapshot().language).toBeNull()
      expect(store.getSnapshot().translations).toEqual({})
    })

    test('choosing a language tells the server and remembers it on this device', async () => {
      const { store, socket } = await joinChannel(TRANSLATING)
      store.setLanguage(Language.DANISH)

      expect(store.getSnapshot().language).toBe(Language.DANISH)
      expect(socket.messages().at(-1)).toEqual({ type: 'set_language', language: Language.DANISH })
      expect(localStorage.getItem('ongea:language')).toBe('da')
    })

    test('choosing the language already chosen does nothing', async () => {
      const { store, socket } = await joinChannel(TRANSLATING)
      store.setLanguage(Language.DANISH)
      const sent = socket.messages().length
      const listener = vi.fn()
      store.subscribe(listener)

      store.setLanguage(Language.DANISH)
      expect(socket.messages()).toHaveLength(sent)
      expect(listener).not.toHaveBeenCalled()
    })

    test('keeps the translations that arrive for my language', async () => {
      const history = [makeTransmission({ id: 'a' }), makeTransmission({ id: 'b' })]
      const { store, socket } = await joinChannel({ ...TRANSLATING, joined: { history } })
      store.setLanguage(Language.DANISH)
      socket.receive(translation('b', Language.DANISH, 'Port to er fri.'))
      socket.receive(translation('a', Language.DANISH, 'Modtaget.'))

      expect(store.getSnapshot().translations).toEqual({ a: 'Modtaget.', b: 'Port to er fri.' })
      expect(
        store.getSnapshot().log.map((t) => t.transcript),
        'the words as spoken are kept',
      ).toEqual(['gate two is clear', 'gate two is clear'])
    })

    test('ignores a translation for a language I have switched away from', async () => {
      const { store, socket } = await joinChannel({
        ...TRANSLATING,
        joined: { history: [makeTransmission({ id: 'a' })] },
      })
      store.setLanguage(Language.DANISH)
      store.setLanguage(Language.SWAHILI)
      socket.receive(translation('a', Language.DANISH, 'Port to er fri.'))
      expect(store.getSnapshot().translations).toEqual({})

      socket.receive(translation('a', Language.SWAHILI, 'Lango la pili liko wazi.'))
      expect(store.getSnapshot().translations).toEqual({ a: 'Lango la pili liko wazi.' })
    })

    test('switching language, or going back to as spoken, drops the translations on screen', async () => {
      const { store, socket } = await joinChannel({
        ...TRANSLATING,
        joined: { history: [makeTransmission({ id: 'a' })] },
      })
      store.setLanguage(Language.DANISH)
      socket.receive(translation('a', Language.DANISH, 'Port to er fri.'))

      store.setLanguage(Language.SWAHILI)
      expect(store.getSnapshot().translations).toEqual({})

      socket.receive(translation('a', Language.SWAHILI, 'Lango la pili liko wazi.'))
      store.setLanguage(null)
      expect(store.getSnapshot().language).toBeNull()
      expect(store.getSnapshot().translations).toEqual({})
      expect(socket.messages().at(-1)).toEqual({ type: 'set_language', language: null })
      expect(localStorage.getItem('ongea:language')).toBe('')
    })

    test('a new transcript for an entry drops the translation of the old words', async () => {
      const history = [makeTransmission({ id: 'a' }), makeTransmission({ id: 'b' })]
      const { store, socket } = await joinChannel({ ...TRANSLATING, joined: { history } })
      store.setLanguage(Language.DANISH)
      socket.receive(translation('a', Language.DANISH, 'Port to er fri.'))
      socket.receive(translation('b', Language.DANISH, 'Modtaget.'))

      socket.receive({
        type: 'transcript',
        transmissionId: 'a',
        speaker: BOB,
        startedAt: 1_000,
        text: 'gate three is clear',
      })
      expect(store.getSnapshot().translations).toEqual({ b: 'Modtaget.' })
    })

    test('a saved language is sent before the join, so the log comes back translated', async () => {
      localStorage.setItem('ongea:language', 'sw')
      const store = new OngeaStore()
      await store.join('Alice', 'ops')
      expect(store.getSnapshot().language).toBe(Language.SWAHILI)

      lastSocket().receive(welcome({ translations: true }))
      expect(lastSocket().messages()).toEqual([
        { type: 'set_language', language: Language.SWAHILI },
        { type: 'join', name: 'Alice', channel: 'ops' },
      ])
    })

    test('a saved language is not sent to a server that does not translate', async () => {
      localStorage.setItem('ongea:language', 'sw')
      const store = new OngeaStore()
      await store.join('Alice', 'ops')
      lastSocket().receive(welcome({ translations: false }))
      expect(lastSocket().messages()).toEqual([{ type: 'join', name: 'Alice', channel: 'ops' }])
    })

    test('the language is sent again after a reconnect', async () => {
      const { store, socket } = await joinChannel(TRANSLATING)
      store.setLanguage(Language.DANISH)
      socket.drop()
      vi.advanceTimersByTime(500)

      lastSocket().receive(welcome({ translations: true }))
      expect(lastSocket().messages()).toEqual([
        { type: 'set_language', language: Language.DANISH },
        { type: 'join', name: 'Alice', channel: 'ops' },
      ])
    })

    test('the choice survives leaving the channel', async () => {
      const { store } = await joinChannel(TRANSLATING)
      store.setLanguage(Language.DANISH)
      store.leave()
      expect(store.getSnapshot().language).toBe(Language.DANISH)
      expect(store.getSnapshot().translations).toEqual({})
    })
  })

  describe('catchUp', () => {
    test('asks for the whole log and builds the brief as it streams', async () => {
      const { store, socket } = await joinChannel()
      store.catchUp()

      expect(socket.messages().at(-1)).toEqual({ type: 'catch_up' })
      expect(store.getSnapshot().summary.status).toBe(SummaryStatus.STREAMING)

      socket.receive({ type: 'summary_delta', text: 'Gate two ' })
      socket.receive({ type: 'summary_delta', text: 'is clear.' })
      expect(store.getSnapshot().summary.text).toBe('Gate two is clear.')

      socket.receive({ type: 'summary_done', count: 3 })
      expect(store.getSnapshot().summary).toEqual({
        status: SummaryStatus.DONE,
        text: 'Gate two is clear.',
        count: 3,
        error: null,
      })
    })

    test('asks only for what was missed, and clears the count once briefed', async () => {
      localStorage.setItem('ongea:seen:ops', '2000')
      const history = [makeTransmission({ id: 'b', startedAt: 3_000 })]
      const { store, socket } = await joinChannel({ joined: { history } })

      store.catchUp()
      expect(socket.messages().at(-1)).toEqual({ type: 'catch_up', since: 2_000 })

      socket.receive({ type: 'summary_done', count: 1 })
      expect(store.getSnapshot().missed).toBeNull()
      expect(localStorage.getItem('ongea:seen:ops')).toBe('3000')
    })

    test('asks from a given moment when told one, whatever is still unread', async () => {
      const { store, socket } = await joinChannel()
      store.catchUp(1_500)
      expect(socket.messages().at(-1)).toEqual({ type: 'catch_up', since: 1_500 })
    })

    test('asks for the whole log for someone who was never on the channel', async () => {
      const history = [makeTransmission({ id: 'a', startedAt: 1_000 })]
      const { store, socket } = await joinChannel({ joined: { history } })
      expect(store.getSnapshot().missed).toEqual({ since: 0, count: 1 })

      store.catchUp()
      expect(socket.messages().at(-1)).toEqual({ type: 'catch_up' })
    })

    test('does not ask twice while one is streaming, or while offline', async () => {
      const { store, socket } = await joinChannel()
      store.catchUp()
      store.catchUp()
      expect(socket.messages().filter((m) => m.type === 'catch_up')).toHaveLength(1)

      const offline = new OngeaStore()
      await offline.join('Alice', 'ops')
      offline.catchUp()
      expect(offline.getSnapshot().summary.status).toBe(SummaryStatus.IDLE)
    })

    test.each([ErrorCode.AI_UNAVAILABLE, ErrorCode.SUMMARY_BUSY, ErrorCode.SUMMARY_FAILED])(
      'shows a %s error in the panel, not the status line',
      async (code) => {
        const { store, socket } = await joinChannel()
        store.catchUp()
        socket.receive({ type: 'error', code, message: 'Could not generate a summary.' })

        expect(store.getSnapshot().summary.status).toBe(SummaryStatus.ERROR)
        expect(store.getSnapshot().summary.error).toBe('Could not generate a summary.')
        expect(store.getSnapshot().notice).toBeNull()
      },
    )
  })

  describe('theme', () => {
    test('starts dark and puts the theme on the page', () => {
      const store = new OngeaStore()
      expect(store.getSnapshot().theme).toBe(Theme.DARK)
      expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
    })

    test('starts with the theme chosen on this device', () => {
      localStorage.setItem('ongea:theme', 'retro')
      const store = new OngeaStore()
      expect(store.getSnapshot().theme).toBe(Theme.RETRO)
      expect(document.documentElement).toHaveAttribute('data-theme', 'retro')
    })

    test('choosing a theme changes the page, tells listeners and remembers it', () => {
      const store = new OngeaStore()
      const listener = vi.fn()
      store.subscribe(listener)

      store.setTheme(Theme.LIGHT)
      expect(store.getSnapshot().theme).toBe(Theme.LIGHT)
      expect(document.documentElement).toHaveAttribute('data-theme', 'light')
      expect(localStorage.getItem('ongea:theme')).toBe('light')
      expect(listener).toHaveBeenCalledTimes(1)
    })

    test('choosing the theme already in use does nothing', () => {
      const store = new OngeaStore()
      const listener = vi.fn()
      store.subscribe(listener)
      store.setTheme(Theme.DARK)
      expect(listener).not.toHaveBeenCalled()
      expect(localStorage.getItem('ongea:theme')).toBeNull()
    })

    test("is not sent to the server: it is this browser's business only", async () => {
      const { store, socket } = await joinChannel()
      const before = socket.sent.length
      store.setTheme(Theme.BASIC)
      expect(socket.sent).toHaveLength(before)
    })

    test('survives joining and leaving, even where nothing can be saved', async () => {
      const store = new OngeaStore()
      store.setTheme(Theme.RETRO)
      // Private browsing can refuse storage; the theme in use must not fall back to the default.
      localStorage.clear()

      await store.join('Alice', 'ops')
      expect(store.getSnapshot().theme).toBe(Theme.RETRO)
      store.leave()
      expect(store.getSnapshot().theme).toBe(Theme.RETRO)
      expect(document.documentElement).toHaveAttribute('data-theme', 'retro')
    })
  })

  describe('markSeen', () => {
    test('remembers the newest transmission and clears the count', async () => {
      const history = [
        makeTransmission({ id: 'a', startedAt: 1_000 }),
        makeTransmission({ id: 'b', startedAt: 3_000 }),
      ]
      const { store } = await joinChannel({ joined: { history } })
      store.markSeen()
      expect(store.getSnapshot().missed).toBeNull()
      expect(localStorage.getItem('ongea:seen:ops')).toBe('3000')
    })
  })

  describe('a dropped connection', () => {
    test('shows reconnecting, then comes back and rejoins', async () => {
      const { store, socket } = await joinChannel()
      socket.receive({ type: 'floor_taken', holder: BOB, transmissionId: 'tx-2', startedAt: 7_000 })
      socket.drop()

      expect(store.getSnapshot().connection).toBe(ConnectionStatus.RECONNECTING)
      expect(store.getSnapshot().floor).toBeNull()
      expect(FakeSocket.instances).toHaveLength(1)

      vi.advanceTimersByTime(500)
      expect(FakeSocket.instances).toHaveLength(2)

      lastSocket().receive(welcome())
      expect(lastSocket().messages()).toEqual([{ type: 'join', name: 'Alice', channel: 'ops' }])
      lastSocket().receive(joined())
      expect(store.getSnapshot().connection).toBe(ConnectionStatus.ONLINE)
    })

    test('waits longer after each failed attempt, and starts over once back', async () => {
      const { socket } = await joinChannel()
      socket.drop()
      vi.advanceTimersByTime(500)
      expect(FakeSocket.instances).toHaveLength(2)

      lastSocket().drop()
      vi.advanceTimersByTime(999)
      expect(FakeSocket.instances).toHaveLength(2)
      vi.advanceTimersByTime(1)
      expect(FakeSocket.instances).toHaveLength(3)

      lastSocket().receive(welcome())
      lastSocket().receive(joined())
      lastSocket().drop()
      vi.advanceTimersByTime(500)
      expect(FakeSocket.instances).toHaveLength(4)
    })

    test('ends a transmission and fails a brief that was in flight', async () => {
      const { store, socket, audio } = await goLive()
      store.catchUp()
      socket.drop()

      expect(store.getSnapshot().talk).toBe(TalkPhase.IDLE)
      expect(audio.setCapturing).toHaveBeenLastCalledWith(false)
      expect(store.getSnapshot().summary).toMatchObject({
        status: SummaryStatus.ERROR,
        error: 'Connection lost.',
      })
    })

    test('ignores messages from a socket that has been replaced', async () => {
      const { store, socket } = await joinChannel()
      socket.drop()
      vi.advanceTimersByTime(500)
      socket.receive({ type: 'presence', members: [] })
      expect(store.getSnapshot().members).toEqual([ALICE, BOB])
    })
  })

  describe('leave', () => {
    test('tells the server, closes up and returns to the join screen', async () => {
      const { store, socket, audio } = await joinChannel()
      store.leave()

      expect(socket.messages().at(-1)).toEqual({ type: 'leave' })
      expect(socket.readyState).toBe(3)
      expect(audio.releaseMic).toHaveBeenCalledTimes(1)
      expect(store.getSnapshot().screen).toBe(Screen.JOIN)
      expect(store.getSnapshot().channel).toBe('')
    })

    test('does not reconnect afterwards', async () => {
      const { store, socket } = await joinChannel()
      socket.drop()
      store.leave()
      vi.advanceTimersByTime(10_000)
      expect(FakeSocket.instances).toHaveLength(1)
    })
  })
})
