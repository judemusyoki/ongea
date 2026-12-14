import { setTimeout as sleep } from 'node:timers/promises'
import { describe, expect, test } from 'vitest'

import { Hub } from '@/hub/Hub'
import type { ServerMessage } from '@ongea/shared/types'
import type { Summarizer, Transcriber } from '@/types/ai'
import type { Connection, HubOptions } from '@/types/hub'
import { ErrorCode } from '@ongea/shared/constants/ErrorCode'
import { ReleaseReason } from '@ongea/shared/constants/ReleaseReason'
import { TranscriptionSource } from '@ongea/shared/constants/TranscriptionSource'

type Of<T extends ServerMessage['type']> = Extract<ServerMessage, { type: T }>

class FakeConn implements Connection {
  sent: ServerMessage[] = []
  audio: Buffer[] = []
  /** Set to simulate a listener whose socket is backed up. */
  congested = false

  constructor(readonly id: string) {}

  send(message: ServerMessage): void {
    this.sent.push(message)
  }

  sendAudio(frame: Buffer): boolean {
    if (this.congested) return false
    this.audio.push(frame)
    return true
  }

  all<T extends ServerMessage['type']>(type: T): Of<T>[] {
    return this.sent.filter((m): m is Of<T> => m.type === type)
  }

  last<T extends ServerMessage['type']>(type: T): Of<T> {
    const found = this.all(type).at(-1)
    if (!found) {
      throw new Error(
        `expected a "${type}" message, got: ${this.sent.map((m) => m.type).join(', ')}`,
      )
    }
    return found
  }
}

const setup = (options: Partial<HubOptions> = {}) => {
  const hub = new Hub({ maxTalkMs: 5_000, historyLimit: 50, ...options })
  const connect = (id: string, channel?: string) => {
    const conn = new FakeConn(id)
    hub.connect(conn)
    if (channel) hub.handleMessage(id, { type: 'join', channel, name: id })
    return conn
  }
  return { hub, connect }
}

/** 100 ms of audio. */
const frame = () => Buffer.alloc(3200, 1)

/** One logged transmission from `conn`, transcribed by its own client. */
const talk = (hub: Hub, conn: FakeConn, text: string): void => {
  hub.handleMessage(conn.id, { type: 'ptt_down' })
  hub.handleAudio(conn.id, frame())
  hub.handleMessage(conn.id, { type: 'ptt_up' })
  const { transmissionId } = conn.last('floor_released')
  hub.handleMessage(conn.id, { type: 'client_transcript', transmissionId, text })
}

describe('Hub: joining', () => {
  test('welcome advertises audio format and capabilities', () => {
    const { connect } = setup()
    const welcome = connect('alice').last('welcome')
    expect(welcome.userId).toBe('alice')
    expect(welcome.audio.sampleRate).toBe(16_000)
    expect(welcome.transcription).toBe(TranscriptionSource.CLIENT)
    expect(welcome.summaries).toBe(false)
  })

  test('joining returns the member list and tells the others', () => {
    const { connect } = setup()
    const alice = connect('alice', 'Ops')
    const bob = connect('bob', 'ops')

    expect(bob.last('joined').channel).toBe('ops')
    expect(bob.last('joined').members.map((m) => m.name)).toEqual(['alice', 'bob'])
    expect(alice.last('presence').members.map((m) => m.name)).toEqual(['alice', 'bob'])
  })

  test('invalid channel or name is rejected', () => {
    const { hub, connect } = setup()
    const alice = connect('alice')
    hub.handleMessage('alice', { type: 'join', channel: 'has spaces!', name: 'alice' })
    hub.handleMessage('alice', { type: 'join', channel: 'ops', name: '   ' })
    expect(alice.all('error').map((e) => e.code)).toEqual([
      ErrorCode.INVALID_JOIN,
      ErrorCode.INVALID_JOIN,
    ])
    expect(alice.all('joined')).toHaveLength(0)
  })
})

describe('Hub: floor control', () => {
  test('only one person holds the floor, and only their audio is relayed', () => {
    const { hub, connect } = setup()
    const alice = connect('alice', 'ops')
    const bob = connect('bob', 'ops')
    const carol = connect('carol', 'other')

    hub.handleMessage('alice', { type: 'ptt_down' })
    hub.handleMessage('bob', { type: 'ptt_down' })

    const granted = alice.last('floor_granted')
    expect(bob.last('floor_taken').transmissionId).toBe(granted.transmissionId)
    expect(bob.last('floor_denied').holder.name).toBe('alice')

    hub.handleAudio('alice', frame())
    hub.handleAudio('bob', frame())

    expect(bob.audio, 'bob hears alice').toHaveLength(1)
    expect(alice.audio, 'alice hears neither herself nor bob').toHaveLength(0)
    expect(carol.audio, 'other channels hear nothing').toHaveLength(0)
  })

  test('releasing the floor lets the next person talk and logs the transmission', () => {
    const { hub, connect } = setup()
    const alice = connect('alice', 'ops')
    const bob = connect('bob', 'ops')

    hub.handleMessage('alice', { type: 'ptt_down' })
    hub.handleAudio('alice', frame())
    hub.handleMessage('alice', { type: 'ptt_up' })

    expect(alice.last('floor_released').reason).toBe(ReleaseReason.RELEASED)
    expect(bob.last('floor_released').reason).toBe(ReleaseReason.RELEASED)
    expect(bob.last('floor_released').logged).toBe(true)

    hub.handleMessage('bob', { type: 'ptt_down' })
    expect(bob.all('floor_granted')).toHaveLength(1)

    const history = connect('dave', 'ops').last('joined')
    expect(history.history.map((t) => t.speaker.name)).toEqual(['alice'])
    expect(history.floor?.holder.name).toBe('bob')
  })

  test('a tap with no audio is not logged', () => {
    const { hub, connect } = setup()
    const alice = connect('alice', 'ops')
    hub.handleMessage('alice', { type: 'ptt_down' })
    hub.handleMessage('alice', { type: 'ptt_up' })
    expect(alice.last('floor_released').logged).toBe(false)
    expect(connect('bob', 'ops').last('joined').history).toHaveLength(0)
  })

  test('the server takes the floor back after the talk limit', async () => {
    const { hub, connect } = setup({ maxTalkMs: 30 })
    const alice = connect('alice', 'ops')
    const bob = connect('bob', 'ops')

    hub.handleMessage('alice', { type: 'ptt_down' })
    await sleep(80)

    expect(alice.last('floor_released').reason).toBe(ReleaseReason.TIMEOUT)
    hub.handleMessage('bob', { type: 'ptt_down' })
    expect(bob.all('floor_granted')).toHaveLength(1)
  })

  test('sending audio faster than real time ends the transmission', () => {
    const { hub, connect } = setup({ maxTalkMs: 1_000 })
    const alice = connect('alice', 'ops')
    const bob = connect('bob', 'ops')

    hub.handleMessage('alice', { type: 'ptt_down' })
    // 2.5 s of audio against a 1 s limit (plus 1 s of slack).
    for (let i = 0; i < 25; i += 1) hub.handleAudio('alice', frame())

    expect(alice.last('floor_released').reason).toBe(ReleaseReason.TIMEOUT)
    expect(bob.audio).toHaveLength(20)
  })

  test('disconnecting while talking frees the floor and updates presence', () => {
    const { hub, connect } = setup()
    connect('alice', 'ops')
    const bob = connect('bob', 'ops')

    hub.handleMessage('alice', { type: 'ptt_down' })
    hub.handleAudio('alice', frame())
    hub.disconnect('alice')

    expect(bob.last('floor_released').reason).toBe(ReleaseReason.DISCONNECTED)
    expect(bob.last('presence').members.map((m) => m.name)).toEqual(['bob'])
    hub.handleMessage('bob', { type: 'ptt_down' })
    expect(bob.all('floor_granted')).toHaveLength(1)
  })

  test('a congested listener loses frames without affecting the others', () => {
    const { hub, connect } = setup()
    connect('alice', 'ops')
    const bob = connect('bob', 'ops')
    const carol = connect('carol', 'ops')
    bob.congested = true

    hub.handleMessage('alice', { type: 'ptt_down' })
    hub.handleAudio('alice', frame())
    hub.handleAudio('alice', frame())

    expect(bob.audio).toHaveLength(0)
    expect(carol.audio).toHaveLength(2)
    expect(hub.stats().droppedAudioFrames).toBe(2)
  })
})

describe('Hub: transcripts', () => {
  test('server transcription is broadcast and kept in the log', async () => {
    const heard: number[] = []
    const transcriber: Transcriber = {
      async transcribe(pcm) {
        heard.push(pcm.length)
        return ' gate two is clear '
      },
    }
    const { hub, connect } = setup({ transcriber })
    const alice = connect('alice', 'ops')
    const bob = connect('bob', 'ops')
    expect(alice.last('welcome').transcription).toBe(TranscriptionSource.SERVER)

    hub.handleMessage('alice', { type: 'ptt_down' })
    for (let i = 0; i < 5; i += 1) hub.handleAudio('alice', frame())
    hub.handleMessage('alice', { type: 'ptt_up' })
    await sleep(10)

    expect(heard).toEqual([16_000])
    expect(bob.last('transcript').text).toBe('gate two is clear')
    expect(alice.last('transcript').speaker.name).toBe('alice')
    expect(connect('dave', 'ops').last('joined').history[0]?.transcript).toBe('gate two is clear')
  })

  test('a failing transcriber does not break the channel', async () => {
    const transcriber: Transcriber = {
      async transcribe() {
        throw new Error('provider down')
      },
    }
    const { hub, connect } = setup({ transcriber })
    const alice = connect('alice', 'ops')

    hub.handleMessage('alice', { type: 'ptt_down' })
    for (let i = 0; i < 5; i += 1) hub.handleAudio('alice', frame())
    hub.handleMessage('alice', { type: 'ptt_up' })
    await sleep(10)

    expect(alice.all('transcript')).toHaveLength(0)
    hub.handleMessage('alice', { type: 'ptt_down' })
    expect(alice.all('floor_granted')).toHaveLength(2)
  })

  test('without server transcription, only the speaker may transcribe their transmission, once', () => {
    const { hub, connect } = setup()
    const alice = connect('alice', 'ops')
    const bob = connect('bob', 'ops')

    hub.handleMessage('alice', { type: 'ptt_down' })
    hub.handleAudio('alice', frame())
    hub.handleMessage('alice', { type: 'ptt_up' })
    const { transmissionId } = alice.last('floor_released')

    hub.handleMessage('bob', {
      type: 'client_transcript',
      transmissionId,
      text: 'bob putting words in her mouth',
    })
    expect(bob.all('transcript')).toHaveLength(0)

    hub.handleMessage('alice', {
      type: 'client_transcript',
      transmissionId,
      text: 'heading to the gate',
    })
    hub.handleMessage('alice', {
      type: 'client_transcript',
      transmissionId,
      text: 'changed my mind',
    })
    expect(bob.all('transcript').map((t) => t.text)).toEqual(['heading to the gate'])
  })
})

describe('Hub: catch-up summaries', () => {
  test('catch-up streams a summary of the transcribed log to the person who asked', async () => {
    const requests: string[][] = []
    const summarizer: Summarizer = {
      async summarize(request, onDelta) {
        requests.push(request.transmissions.map((t) => `${t.speaker.name}: ${t.transcript}`))
        onDelta(`For ${request.listener}: `)
        onDelta('gate is clear.')
      },
    }
    const { hub, connect } = setup({ summarizer })
    const alice = connect('alice', 'ops')
    const bob = connect('bob', 'ops')
    talk(hub, alice, 'gate two is clear')
    talk(hub, bob, 'copy that')

    const carol = connect('carol', 'ops')
    hub.handleMessage('carol', { type: 'catch_up' })
    await sleep(10)

    expect(requests).toEqual([['alice: gate two is clear', 'bob: copy that']])
    expect(
      carol
        .all('summary_delta')
        .map((d) => d.text)
        .join(''),
    ).toBe('For carol: gate is clear.')
    expect(carol.last('summary_done').count).toBe(2)
    expect(alice.all('summary_delta'), 'summaries are private to the requester').toHaveLength(0)

    hub.handleMessage('carol', { type: 'catch_up', since: Date.now() + 1000 })
    await sleep(10)
    expect(carol.last('summary_done').count).toBe(0)
    expect(requests, 'nothing to summarise means no model call').toHaveLength(1)
  })

  test('catch-up reports when summaries are off or the model fails', async () => {
    const off = setup()
    const alice = off.connect('alice', 'ops')
    off.hub.handleMessage('alice', { type: 'catch_up' })
    expect(alice.last('error').code).toBe(ErrorCode.AI_UNAVAILABLE)

    const failing = setup({
      summarizer: {
        async summarize() {
          throw new Error('secret internal detail')
        },
      },
    })
    const bob = failing.connect('bob', 'ops')
    talk(failing.hub, bob, 'hello')
    failing.hub.handleMessage('bob', { type: 'catch_up' })
    await sleep(10)
    expect(bob.last('error').code).toBe(ErrorCode.SUMMARY_FAILED)
    expect(bob.last('error').message).not.toMatch(/secret/)
  })

  test('leaving mid-summary cancels the model call', async () => {
    let aborted = false
    const summarizer: Summarizer = {
      summarize: (_request, _onDelta, signal) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => {
            aborted = true
            reject(new Error('aborted'))
          })
        }),
    }
    const { hub, connect } = setup({ summarizer })
    const alice = connect('alice', 'ops')
    talk(hub, alice, 'hello')
    hub.handleMessage('alice', { type: 'catch_up' })
    hub.disconnect('alice')
    await sleep(10)

    expect(aborted).toBe(true)
    expect(alice.all('error')).toHaveLength(0)
  })
})
