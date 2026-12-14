// Lib
import { applyTheme } from '@/lib/applyTheme'
import { createInitialState } from '@/lib/createInitialState'
import { getPreference } from '@/lib/getPreference'
import { getReconnectDelay } from '@/lib/getReconnectDelay'
import { getSocketUrl } from '@/lib/getSocketUrl'
import { isDictationSupported } from '@/lib/isDictationSupported'
import { normaliseChannel } from '@/lib/normaliseChannel'
import { savePreference } from '@/lib/savePreference'

// Audio
import { AudioEngine } from '@/audio/AudioEngine'
import { Dictation } from '@/audio/Dictation'

// Types
import type { ClientMessage, ServerMessage } from '@ongea/shared/types'
import type { State } from '@/types/state'

// Constants
import { ErrorCode } from '@ongea/shared/constants/ErrorCode'
import type { Language } from '@ongea/shared/constants/Language'
import { ReleaseReason } from '@ongea/shared/constants/ReleaseReason'
import { TranscriptionSource } from '@ongea/shared/constants/TranscriptionSource'
import { ConnectionStatus } from '@/constants/ConnectionStatus'
import { Screen } from '@/constants/Screen'
import {
  BROWSER_TRANSCRIPT_WAIT_MS,
  CHANNEL_PATTERN,
  HANG_MS,
  LANGUAGE_PREFERENCE,
  MAX_PENDING_FRAMES,
  NAME_MAX_CHARS,
  NOTICE_MS,
  SERVER_TRANSCRIPT_WAIT_MS,
  SUMMARY_ERRORS,
} from '@/constants/store'
import { SummaryStatus } from '@/constants/SummaryStatus'
import { TalkPhase } from '@/constants/TalkPhase'
import type { Theme } from '@/constants/Theme'
import { THEME_PREFERENCE } from '@/constants/themes'
import { Tone } from '@/constants/Tone'

/** Owns the socket, the audio and all UI state. React reads it through `useOngea`. */
export class OngeaStore {
  readonly audio = new AudioEngine()

  private state = createInitialState()
  private readonly listeners = new Set<() => void>()
  private ws: WebSocket | null = null
  /** The channel we want to be in; set while joined, so a dropped socket knows to come back. */
  private wanted: { name: string; channel: string } | null = null
  private retries = 0
  private retryTimer: number | undefined
  private hangTimer: number | undefined
  private noticeTimer: number | undefined
  private granted = false
  /** The current notice is "someone else is talking", shown because my press was refused. */
  private refused = false
  private pending: ArrayBuffer[] = []
  private dictation: Dictation | null = null
  private heard: Promise<string> = Promise.resolve('')

  constructor() {
    this.audio.onFrame = (frame) => this.onFrame(frame)
    // index.html sets the same attribute before the first paint; this keeps the two in step.
    applyTheme(this.state.theme)
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getSnapshot = (): State => this.state

  /** Call from a click: browsers only unlock audio and the mic prompt on a user gesture. */
  async join(rawName: string, rawChannel: string): Promise<void> {
    const name = rawName.trim().replace(/\s+/g, ' ')
    const channel = normaliseChannel(rawChannel)
    if (!name || name.length > NAME_MAX_CHARS) {
      this.set({ joinError: `Enter a name of up to ${NAME_MAX_CHARS} characters.` })
      return
    }
    if (!CHANNEL_PATTERN.test(channel)) {
      this.set({ joinError: 'Channel names use letters, numbers, "-" and "_".' })
      return
    }
    this.wanted = { name, channel }
    this.set({
      ...createInitialState(),
      theme: this.state.theme,
      screen: Screen.CHANNEL,
      name,
      channel,
      canDictate: isDictationSupported(),
    })
    await this.audio.start()
    const micReady = await this.audio.enableMic()
    // They may have backed out while the permission prompt was open.
    if (this.wanted?.channel !== channel) return
    this.set({ micReady })
    this.connect()
  }

  leave(): void {
    this.wanted = null
    window.clearTimeout(this.retryTimer)
    this.send({ type: 'leave' })
    const ws = this.ws
    this.ws = null
    ws?.close()
    this.endTalk()
    this.audio.releaseMic()
    this.set({ ...createInitialState(), theme: this.state.theme })
  }

  /** Talk button down. */
  press(): void {
    const { talk, connection, micReady, clientTranscribes, canDictate } = this.state
    if (talk !== TalkPhase.IDLE || connection !== ConnectionStatus.ONLINE || !micReady) return
    // Capture starts now and is held back until the server grants the floor, so the first word is not lost.
    this.pending = []
    this.granted = false
    this.audio.setCapturing(true)
    if (clientTranscribes && canDictate) {
      this.dictation = new Dictation((caption) => this.set({ caption }))
    }
    this.send({ type: 'ptt_down' })
    this.set({ talk: TalkPhase.REQUESTING, caption: '' })
  }

  /** Talk button up. */
  release(): void {
    const { talk } = this.state
    if (talk === TalkPhase.REQUESTING) {
      // Let go before the server answered: call it off.
      this.send({ type: 'ptt_up' })
      this.endTalk()
      return
    }
    if (talk !== TalkPhase.LIVE) return
    this.set({ talk: TalkPhase.CLOSING })
    // People let go as they finish their last word. Keep the mic open a moment so it is not clipped.
    this.hangTimer = window.setTimeout(() => this.stopSending(), HANG_MS)
  }

  /** Asks for a brief of everything after `since`; by default what I missed, or the whole log if I missed nothing. */
  catchUp(since: number | undefined = this.state.missed?.since): void {
    const { summary, connection } = this.state
    if (summary.status === SummaryStatus.STREAMING || connection !== ConnectionStatus.ONLINE) return
    this.set({ summary: { status: SummaryStatus.STREAMING, text: '', count: 0, error: null } })
    this.send(since ? { type: 'catch_up', since } : { type: 'catch_up' })
  }

  /** Changes the look of the app and remembers it on this device. */
  setTheme(theme: Theme): void {
    if (theme === this.state.theme) return
    savePreference(THEME_PREFERENCE, theme)
    applyTheme(theme)
    this.set({ theme })
  }

  /** Picks the language transcripts and briefs are shown in. Null goes back to showing them as spoken. */
  setLanguage(language: Language | null): void {
    if (language === this.state.language) return
    savePreference(LANGUAGE_PREFERENCE, language ?? '')
    this.set({ language, translations: {} })
    this.send({ type: 'set_language', language })
  }

  /** "I've seen these": clears the missed count. */
  markSeen(): void {
    const latest = this.state.log.at(-1)
    if (latest) savePreference(`seen:${this.state.channel}`, String(latest.startedAt))
    this.set({ missed: null })
  }

  private connect(): void {
    const ws = new WebSocket(getSocketUrl())
    ws.binaryType = 'arraybuffer'
    this.ws = ws
    ws.onmessage = (event) => {
      if (ws !== this.ws) return
      if (typeof event.data === 'string') this.handle(JSON.parse(event.data) as ServerMessage)
      else this.audio.play(event.data as ArrayBuffer)
    }
    ws.onclose = () => {
      if (ws === this.ws) this.onClosed()
    }
  }

  private onClosed(): void {
    this.ws = null
    this.endTalk()
    if (!this.wanted) return
    const { summary } = this.state
    this.set({
      connection: ConnectionStatus.RECONNECTING,
      floor: null,
      summary:
        summary.status === SummaryStatus.STREAMING
          ? { ...summary, status: SummaryStatus.ERROR, error: 'Connection lost.' }
          : summary,
    })
    const delay = getReconnectDelay(this.retries)
    this.retries += 1
    this.retryTimer = window.setTimeout(() => this.connect(), delay)
  }

  private handle(message: ServerMessage): void {
    switch (message.type) {
      case 'welcome':
        this.set({
          userId: message.userId,
          maxTalkMs: message.maxTalkMs,
          summariesEnabled: message.summaries,
          translationsEnabled: message.translations,
          clientTranscribes: message.transcription === TranscriptionSource.CLIENT,
        })
        // Before joining, so the log that comes back is translated without a second request.
        if (message.translations && this.state.language) {
          this.send({ type: 'set_language', language: this.state.language })
        }
        if (this.wanted) this.send({ type: 'join', ...this.wanted })
        return

      case 'joined': {
        this.retries = 0
        const lastSeen = Number(getPreference(`seen:${message.channel}`)) || 0
        const count = message.history.filter((t) => t.startedAt > lastSeen).length
        this.set({
          connection: ConnectionStatus.ONLINE,
          channel: message.channel,
          members: message.members,
          log: message.history,
          floor: message.floor ? { ...message.floor, receivedAt: Date.now(), mine: false } : null,
          missed: count > 0 ? { since: lastSeen, count } : null,
        })
        history.replaceState(null, '', `#${message.channel}`)
        return
      }

      case 'presence':
        this.set({ members: message.members })
        return

      case 'floor_granted': {
        if (this.state.talk !== TalkPhase.REQUESTING || !this.state.userId) return
        this.granted = true
        for (const frame of this.pending) this.ws?.send(frame)
        this.pending = []
        this.audio.tone(Tone.GRANTED)
        this.set({
          talk: TalkPhase.LIVE,
          floor: {
            holder: { id: this.state.userId, name: this.state.name },
            transmissionId: message.transmissionId,
            startedAt: message.startedAt,
            receivedAt: Date.now(),
            mine: true,
          },
        })
        return
      }

      case 'floor_denied':
        if (this.state.talk !== TalkPhase.REQUESTING) return
        this.endTalk()
        this.audio.tone(Tone.DENIED)
        this.notify(`${message.holder.name} is talking`)
        this.refused = true
        return

      case 'floor_taken':
        this.set({
          floor: {
            holder: message.holder,
            transmissionId: message.transmissionId,
            startedAt: message.startedAt,
            receivedAt: Date.now(),
            mine: false,
          },
        })
        return

      case 'floor_released':
        // "X is talking" stops being true the moment X lets go.
        if (this.refused) this.clearNotice()
        this.onReleased(message)
        return

      case 'transcript': {
        // A translation of the words this replaces would be wrong; the new one follows.
        const { [message.transmissionId]: stale, ...translations } = this.state.translations
        this.set({
          log: this.state.log.map((t) =>
            t.id === message.transmissionId ? { ...t, transcript: message.text } : t,
          ),
          transcribing: this.state.transcribing.filter((id) => id !== message.transmissionId),
          translations: stale === undefined ? this.state.translations : translations,
        })
        return
      }

      case 'translation':
        // One for a language I have since switched away from is no use.
        if (message.language !== this.state.language) return
        this.set({
          translations: { ...this.state.translations, [message.transmissionId]: message.text },
        })
        return

      case 'summary_delta':
        this.set({
          summary: { ...this.state.summary, text: this.state.summary.text + message.text },
        })
        return

      case 'summary_done':
        this.set({
          summary: { ...this.state.summary, status: SummaryStatus.DONE, count: message.count },
        })
        this.markSeen()
        return

      case 'error':
        if (message.code === ErrorCode.INVALID_JOIN) {
          this.leave()
          this.set({ joinError: message.message })
        } else if (SUMMARY_ERRORS.includes(message.code)) {
          this.set({
            summary: { ...this.state.summary, status: SummaryStatus.ERROR, error: message.message },
          })
        } else {
          this.notify(message.message)
        }
        return
    }
  }

  private onReleased(message: Extract<ServerMessage, { type: 'floor_released' }>): void {
    const { floor, missed, channel, clientTranscribes } = this.state
    if (!floor || floor.transmissionId !== message.transmissionId) return

    let log = this.state.log
    if (message.logged) {
      log = [
        ...log,
        {
          id: floor.transmissionId,
          channel,
          speaker: floor.holder,
          startedAt: floor.startedAt,
          durationMs: message.durationMs,
          endReason: message.reason,
          transcript: null,
        },
      ]
      // Heard live, so it is not "missed", unless older missed ones are still waiting to be read.
      if (!missed) savePreference(`seen:${channel}`, String(floor.startedAt))
      this.expectTranscript(
        floor.transmissionId,
        clientTranscribes ? BROWSER_TRANSCRIPT_WAIT_MS : SERVER_TRANSCRIPT_WAIT_MS,
      )
    }

    if (floor.mine) {
      // Still sending means the server took the floor back (time limit), not us letting go.
      if (this.granted) this.stopSending()
      if (message.reason === ReleaseReason.TIMEOUT) this.notify('Time limit reached')
      const heard = this.heard
      this.heard = Promise.resolve('')
      if (message.logged && clientTranscribes) {
        void heard.then((text) => {
          if (text) {
            this.send({
              type: 'client_transcript',
              transmissionId: message.transmissionId,
              text,
            })
          }
        })
      }
      this.set({ talk: TalkPhase.IDLE, caption: '', floor: null, log })
    } else {
      if (message.logged) this.audio.tone(Tone.ROGER)
      this.set({ floor: null, log })
    }
  }

  /** Marks an entry as waiting for its transcript, and gives up after `waitMs` (silence, or a failed transcription). */
  private expectTranscript(id: string, waitMs: number): void {
    this.set({ transcribing: [...this.state.transcribing, id] })
    window.setTimeout(() => {
      if (this.state.transcribing.includes(id)) {
        this.set({ transcribing: this.state.transcribing.filter((other) => other !== id) })
      }
    }, waitMs)
  }

  /** Stops the mic and tells the server we are done. The server answers with `floor_released`. */
  private stopSending(): void {
    window.clearTimeout(this.hangTimer)
    this.audio.setCapturing(false)
    this.granted = false
    this.heard = this.dictation?.stop() ?? Promise.resolve('')
    this.dictation = null
    this.send({ type: 'ptt_up' })
  }

  /** Abandons a transmission without the usual handshake (denied, cancelled, disconnected). */
  private endTalk(): void {
    window.clearTimeout(this.hangTimer)
    this.audio.setCapturing(false)
    this.granted = false
    this.pending = []
    this.dictation?.abort()
    this.dictation = null
    if (this.state.talk !== TalkPhase.IDLE || this.state.caption) {
      this.set({ talk: TalkPhase.IDLE, caption: '' })
    }
  }

  private onFrame(frame: ArrayBuffer): void {
    if (this.granted) {
      if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(frame)
    } else if (
      this.state.talk === TalkPhase.REQUESTING &&
      this.pending.length < MAX_PENDING_FRAMES
    ) {
      this.pending.push(frame)
    }
  }

  private send(message: ClientMessage): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(message))
  }

  private notify(notice: string): void {
    window.clearTimeout(this.noticeTimer)
    this.refused = false
    this.set({ notice })
    this.noticeTimer = window.setTimeout(() => this.clearNotice(), NOTICE_MS)
  }

  private clearNotice(): void {
    window.clearTimeout(this.noticeTimer)
    this.refused = false
    this.set({ notice: null })
  }

  private set(patch: Partial<State>): void {
    this.state = { ...this.state, ...patch }
    for (const listener of this.listeners) listener()
  }
}
