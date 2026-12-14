// Node
import { randomUUID } from 'node:crypto'

// Server
import { SummaryError } from '@/ai/SummaryError'

// Types
import type { ClientMessage, Member, ServerMessage, Transmission } from '@ongea/shared/types'
import type { Transcriber } from '@/types/ai'
import type { ActiveTransmission, Channel, Connection, HubOptions, Session } from '@/types/hub'

// Constants
import { AUDIO } from '@ongea/shared/constants/Audio'
import { ErrorCode } from '@ongea/shared/constants/ErrorCode'
import type { Language } from '@ongea/shared/constants/Language'
import { LANGUAGE_NAMES } from '@ongea/shared/constants/LanguageNames'
import { ReleaseReason } from '@ongea/shared/constants/ReleaseReason'
import { TranscriptionSource } from '@ongea/shared/constants/TranscriptionSource'
import {
  BYTES_PER_MS,
  CHANNEL_PATTERN,
  HISTORY_ON_JOIN,
  MIN_TRANSCRIBE_MS,
  NAME_MAX_CHARS,
  SUMMARY_MAX_TRANSMISSIONS,
  TRANSCRIPT_MAX_CHARS,
} from '@/constants/hub'

/**
 * Channels, presence and floor control. Holds all state in memory for one
 * process and knows nothing about WebSockets.
 */
export class Hub {
  private readonly sessions = new Map<string, Session>()
  private readonly channels = new Map<string, Channel>()
  private readonly audioBudgetBytes: number
  private droppedAudioFrames = 0

  constructor(private readonly options: HubOptions) {
    // A second of slack over the talk limit; a client sending faster than real time hits this first.
    this.audioBudgetBytes = (options.maxTalkMs + 1000) * BYTES_PER_MS
  }

  connect(conn: Connection): void {
    this.sessions.set(conn.id, {
      conn,
      member: null,
      channel: null,
      summary: null,
      language: null,
    })
    conn.send({
      type: 'welcome',
      userId: conn.id,
      audio: AUDIO,
      maxTalkMs: this.options.maxTalkMs,
      transcription: this.options.transcriber
        ? TranscriptionSource.SERVER
        : TranscriptionSource.CLIENT,
      summaries: Boolean(this.options.summarizer),
      translations: Boolean(this.options.translator),
    })
  }

  disconnect(connId: string): void {
    const session = this.sessions.get(connId)
    if (!session) return
    this.sessions.delete(connId)
    this.leave(session, ReleaseReason.DISCONNECTED)
  }

  handleMessage(connId: string, message: ClientMessage): void {
    const session = this.sessions.get(connId)
    if (!session) return
    switch (message.type) {
      case 'join':
        return this.join(session, message.channel, message.name)
      case 'leave':
        return this.leave(session, ReleaseReason.RELEASED)
      case 'ptt_down':
        return this.requestFloor(session)
      case 'ptt_up': {
        const channel = session.channel
        if (channel?.floor?.speaker === session) this.release(channel, ReleaseReason.RELEASED)
        return
      }
      case 'client_transcript':
        return this.acceptClientTranscript(session, message.transmissionId, message.text)
      case 'catch_up':
        void this.catchUp(session, message.since ?? 0)
        return
      case 'set_language':
        return this.setLanguage(session, message.language)
    }
  }

  handleAudio(connId: string, frame: Buffer): void {
    const session = this.sessions.get(connId)
    const channel = session?.channel
    const tx = channel?.floor
    // Frames from anyone but the floor holder are dropped. That is normal just after a release.
    if (!session || !channel || !tx || tx.speaker !== session) return
    if (frame.length === 0 || frame.length % 2 !== 0) return

    tx.audioBytes += frame.length
    if (tx.audioBytes > this.audioBudgetBytes) {
      this.release(channel, ReleaseReason.TIMEOUT)
      return
    }
    if (this.options.transcriber) tx.chunks.push(frame)
    for (const peer of channel.sessions) {
      if (peer !== session && !peer.conn.sendAudio(frame)) this.droppedAudioFrames += 1
    }
  }

  stats() {
    return {
      connections: this.sessions.size,
      channels: this.channels.size,
      droppedAudioFrames: this.droppedAudioFrames,
    }
  }

  listChannels() {
    return [...this.channels.values()].map((channel) => ({
      name: channel.name,
      members: channel.sessions.size,
      talking: channel.floor?.speaker.member?.name ?? null,
    }))
  }

  private join(session: Session, rawChannel: string, rawName: string): void {
    const channelName = rawChannel.trim().toLowerCase()
    const name = rawName.trim().replace(/\s+/g, ' ')
    if (!CHANNEL_PATTERN.test(channelName) || name.length === 0 || name.length > NAME_MAX_CHARS) {
      session.conn.send({
        type: 'error',
        code: ErrorCode.INVALID_JOIN,
        message: `Channel must be 1-32 characters of a-z, 0-9, "-" or "_"; name must be 1-${NAME_MAX_CHARS} characters.`,
      })
      return
    }
    if (session.channel) this.leave(session, ReleaseReason.RELEASED)

    let channel = this.channels.get(channelName)
    if (!channel) {
      channel = {
        name: channelName,
        sessions: new Set(),
        floor: null,
        history: [],
        translations: new Map(),
      }
      this.channels.set(channelName, channel)
    }
    session.member = { id: session.conn.id, name }
    session.channel = channel
    channel.sessions.add(session)

    const floor = channel.floor
    session.conn.send({
      type: 'joined',
      channel: channelName,
      members: this.members(channel),
      floor: floor
        ? { holder: floor.speaker.member!, transmissionId: floor.id, startedAt: floor.startedAt }
        : null,
      history: channel.history.slice(-HISTORY_ON_JOIN),
    })
    this.broadcast(channel, { type: 'presence', members: this.members(channel) }, session)
    this.translateHistory(session, channel)
    this.log('join', { channel: channelName, name, members: channel.sessions.size })
  }

  private leave(session: Session, floorReason: ReleaseReason): void {
    session.summary?.abort()
    const channel = session.channel
    if (!channel) return
    session.channel = null
    channel.sessions.delete(session)
    if (channel.floor?.speaker === session) this.release(channel, floorReason)
    this.broadcast(channel, { type: 'presence', members: this.members(channel) })
    // A channel with a log is kept so people who rejoin can catch up.
    if (channel.sessions.size === 0 && channel.history.length === 0) {
      this.channels.delete(channel.name)
    }
    this.log('leave', {
      channel: channel.name,
      name: session.member?.name,
      members: channel.sessions.size,
    })
  }

  private requestFloor(session: Session): void {
    const channel = session.channel
    if (!channel) {
      session.conn.send({
        type: 'error',
        code: ErrorCode.NOT_IN_CHANNEL,
        message: 'Join a channel before talking.',
      })
      return
    }
    const current = channel.floor
    if (current) {
      if (current.speaker !== session) {
        session.conn.send({ type: 'floor_denied', holder: current.speaker.member! })
      }
      return
    }
    const tx: ActiveTransmission = {
      id: randomUUID(),
      speaker: session,
      startedAt: Date.now(),
      audioBytes: 0,
      chunks: [],
      timer: setTimeout(() => this.release(channel, ReleaseReason.TIMEOUT), this.options.maxTalkMs),
    }
    channel.floor = tx
    session.conn.send({ type: 'floor_granted', transmissionId: tx.id, startedAt: tx.startedAt })
    this.broadcast(
      channel,
      {
        type: 'floor_taken',
        holder: session.member!,
        transmissionId: tx.id,
        startedAt: tx.startedAt,
      },
      session,
    )
  }

  private release(channel: Channel, reason: ReleaseReason): void {
    const tx = channel.floor
    if (!tx) return
    clearTimeout(tx.timer)
    channel.floor = null

    const durationMs = Date.now() - tx.startedAt
    // A button tap with no audio is not worth a log entry.
    const logged = tx.audioBytes > 0
    const released: ServerMessage = {
      type: 'floor_released',
      transmissionId: tx.id,
      reason,
      durationMs,
      logged,
    }
    this.broadcast(channel, released)
    // The speaker has already been removed from the channel if they left or dropped; a closed socket ignores this.
    if (!channel.sessions.has(tx.speaker)) tx.speaker.conn.send(released)

    if (!logged) return

    const record: Transmission = {
      id: tx.id,
      channel: channel.name,
      speaker: tx.speaker.member!,
      startedAt: tx.startedAt,
      durationMs,
      endReason: reason,
      transcript: null,
    }
    channel.history.push(record)
    if (channel.history.length > this.options.historyLimit) {
      const dropped = channel.history.shift()
      if (dropped) channel.translations.delete(dropped.id)
    }
    this.log('transmission', {
      channel: channel.name,
      speaker: record.speaker.name,
      durationMs,
      reason,
    })

    if (this.options.transcriber && tx.audioBytes >= MIN_TRANSCRIBE_MS * BYTES_PER_MS) {
      void this.transcribe(this.options.transcriber, channel, record, Buffer.concat(tx.chunks))
    }
  }

  private async transcribe(
    transcriber: Transcriber,
    channel: Channel,
    record: Transmission,
    pcm: Buffer,
  ): Promise<void> {
    try {
      const text = (await transcriber.transcribe(pcm, AUDIO.sampleRate)).trim()
      if (text) this.setTranscript(channel, record, text)
    } catch (error) {
      this.log('transcribe_failed', {
        channel: channel.name,
        transmissionId: record.id,
        error: String(error),
      })
    }
  }

  private acceptClientTranscript(session: Session, transmissionId: string, rawText: string): void {
    const channel = session.channel
    // With server-side speech-to-text, the server's transcript is the only one.
    if (!channel || this.options.transcriber) return
    const record = channel.history.find((t) => t.id === transmissionId)
    const text = rawText.trim().slice(0, TRANSCRIPT_MAX_CHARS)
    // People may only transcribe their own words, and only once.
    if (!record || record.speaker.id !== session.conn.id || record.transcript !== null || !text) {
      return
    }
    this.setTranscript(channel, record, text)
  }

  private setTranscript(channel: Channel, record: Transmission, text: string): void {
    record.transcript = text
    this.broadcast(channel, {
      type: 'transcript',
      transmissionId: record.id,
      speaker: record.speaker,
      startedAt: record.startedAt,
      text,
    })
    // The original goes out first and at once; each translation follows when it is ready.
    const languages = new Set<Language>()
    for (const session of channel.sessions) if (session.language) languages.add(session.language)
    for (const language of languages) {
      void this.translation(channel, record, language).then((translated) => {
        if (!translated) return
        for (const session of channel.sessions) {
          if (session.language === language) {
            this.sendTranslation(session, record, language, translated)
          }
        }
      })
    }
  }

  private setLanguage(session: Session, language: Language | null): void {
    if (!this.options.translator) return
    session.language = language
    if (session.channel) this.translateHistory(session, session.channel)
  }

  /** Translates the part of the log this listener was sent on joining. Newest first, so the end of the log they are looking at changes first. */
  private translateHistory(session: Session, channel: Channel): void {
    const language = session.language
    if (!language) return
    for (const record of channel.history.slice(-HISTORY_ON_JOIN).reverse()) {
      void this.translation(channel, record, language).then((translated) => {
        // They may have left, or picked another language, while the model was working.
        if (translated && session.channel === channel && session.language === language) {
          this.sendTranslation(session, record, language, translated)
        }
      })
    }
  }

  /** One model call per transmission per language, however many listeners read that language. Null if there is nothing to show. */
  private translation(
    channel: Channel,
    record: Transmission,
    language: Language,
  ): Promise<string | null> {
    const translator = this.options.translator
    if (!translator || record.transcript === null) return Promise.resolve(null)
    let byLanguage = channel.translations.get(record.id)
    if (!byLanguage) {
      byLanguage = new Map()
      channel.translations.set(record.id, byLanguage)
    }
    let pending = byLanguage.get(language)
    if (!pending) {
      const made = byLanguage
      pending = translator.translate(record.transcript, language).then(
        (text) => text.trim() || null,
        (error: unknown) => {
          // Forgotten, so the next listener who needs it tries again. The original transcript is still on screen.
          made.delete(language)
          this.log('translate_failed', {
            channel: channel.name,
            transmissionId: record.id,
            language,
            error: String(error),
          })
          return null
        },
      )
      byLanguage.set(language, pending)
    }
    return pending
  }

  private sendTranslation(
    session: Session,
    record: Transmission,
    language: Language,
    text: string,
  ): void {
    session.conn.send({ type: 'translation', transmissionId: record.id, language, text })
  }

  private async catchUp(session: Session, since: number): Promise<void> {
    const { conn, channel, member } = session
    if (!channel || !member) {
      conn.send({
        type: 'error',
        code: ErrorCode.NOT_IN_CHANNEL,
        message: 'Join a channel first.',
      })
      return
    }
    const summarizer = this.options.summarizer
    if (!summarizer) {
      conn.send({
        type: 'error',
        code: ErrorCode.AI_UNAVAILABLE,
        message: 'AI summaries are not enabled on this server.',
      })
      return
    }
    if (session.summary) {
      conn.send({
        type: 'error',
        code: ErrorCode.SUMMARY_BUSY,
        message: 'A summary is already on its way.',
      })
      return
    }
    const transmissions = channel.history
      .filter((t) => t.transcript !== null && t.startedAt > since)
      .slice(-SUMMARY_MAX_TRANSMISSIONS)
    if (transmissions.length === 0) {
      conn.send({ type: 'summary_done', count: 0 })
      return
    }

    const abort = new AbortController()
    session.summary = abort
    try {
      await summarizer.summarize(
        {
          channel: channel.name,
          listener: member.name,
          transmissions,
          language: session.language ? LANGUAGE_NAMES[session.language] : undefined,
        },
        (text) => conn.send({ type: 'summary_delta', text }),
        abort.signal,
      )
      conn.send({ type: 'summary_done', count: transmissions.length })
    } catch (error) {
      if (abort.signal.aborted) return
      this.log('summary_failed', { channel: channel.name, error: String(error) })
      conn.send({
        type: 'error',
        code: ErrorCode.SUMMARY_FAILED,
        message: error instanceof SummaryError ? error.message : 'Could not generate a summary.',
      })
    } finally {
      session.summary = null
    }
  }

  private members(channel: Channel): Member[] {
    return [...channel.sessions].map((s) => s.member!)
  }

  private broadcast(channel: Channel, message: ServerMessage, except?: Session): void {
    for (const session of channel.sessions) {
      if (session !== except) session.conn.send(message)
    }
  }

  private log(event: string, data?: Record<string, unknown>): void {
    this.options.log?.(event, data)
  }
}
