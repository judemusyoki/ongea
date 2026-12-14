// Types
import type { Member, ServerMessage, Transmission } from '@ongea/shared/types'
import type { Summarizer, Transcriber } from '@/types/ai'

/** Writes one structured log line. */
export type LogEvent = (event: string, data?: Record<string, unknown>) => void

/** What the hub needs from a client connection. The WebSocket gateway implements it; tests fake it. */
export type Connection = {
  readonly id: string
  send(message: ServerMessage): void
  /** Returns false if the frame was dropped because this listener is not keeping up. */
  sendAudio(frame: Buffer): boolean
}

export type HubOptions = {
  maxTalkMs: number
  /** Transmissions kept per channel. */
  historyLimit: number
  transcriber?: Transcriber
  summarizer?: Summarizer
  log?: LogEvent
}

export type Session = {
  conn: Connection
  member: Member | null
  channel: Channel | null
  summary: AbortController | null
}

export type ActiveTransmission = {
  id: string
  speaker: Session
  startedAt: number
  audioBytes: number
  /** Kept only when a transcriber is configured. */
  chunks: Buffer[]
  timer: NodeJS.Timeout
}

export type Channel = {
  name: string
  sessions: Set<Session>
  floor: ActiveTransmission | null
  history: Transmission[]
}
