import { randomUUID } from 'node:crypto';
import { AUDIO, type ClientMessage, type Member, type ReleaseReason, type ServerMessage, type Transmission } from '@ongea/shared';
import { SummaryError, type Summarizer } from './ai/summarizer';
import type { Transcriber } from './ai/transcriber';

/** What the hub needs from a client connection. The WebSocket gateway implements it; tests fake it. */
export interface Connection {
  readonly id: string;
  send(message: ServerMessage): void;
  /** Returns false if the frame was dropped because this listener is not keeping up. */
  sendAudio(frame: Buffer): boolean;
}

export interface HubOptions {
  maxTalkMs: number;
  /** Transmissions kept per channel. */
  historyLimit: number;
  transcriber?: Transcriber;
  summarizer?: Summarizer;
  log?: (event: string, data?: Record<string, unknown>) => void;
}

interface Session {
  conn: Connection;
  member: Member | null;
  channel: Channel | null;
  summary: AbortController | null;
}

interface ActiveTransmission {
  id: string;
  speaker: Session;
  startedAt: number;
  audioBytes: number;
  /** Kept only when a transcriber is configured. */
  chunks: Buffer[];
  timer: NodeJS.Timeout;
}

interface Channel {
  name: string;
  sessions: Set<Session>;
  floor: ActiveTransmission | null;
  history: Transmission[];
}

const BYTES_PER_MS = (AUDIO.sampleRate * 2) / 1000;
const CHANNEL_PATTERN = /^[a-z0-9][a-z0-9_-]{0,31}$/;
const NAME_MAX_CHARS = 32;
const TRANSCRIPT_MAX_CHARS = 2000;
const HISTORY_ON_JOIN = 50;
const SUMMARY_MAX_TRANSMISSIONS = 200;
/** Clips shorter than this are button taps, not speech. */
const MIN_TRANSCRIBE_MS = 300;

/**
 * Channels, presence and floor control. Holds all state in memory for one
 * process and knows nothing about WebSockets.
 */
export class Hub {
  private readonly sessions = new Map<string, Session>();
  private readonly channels = new Map<string, Channel>();
  private readonly audioBudgetBytes: number;
  private droppedAudioFrames = 0;

  constructor(private readonly options: HubOptions) {
    // A second of slack over the talk limit; a client sending faster than real time hits this first.
    this.audioBudgetBytes = (options.maxTalkMs + 1000) * BYTES_PER_MS;
  }

  connect(conn: Connection): void {
    this.sessions.set(conn.id, { conn, member: null, channel: null, summary: null });
    conn.send({
      type: 'welcome',
      userId: conn.id,
      audio: AUDIO,
      maxTalkMs: this.options.maxTalkMs,
      transcription: this.options.transcriber ? 'server' : 'client',
      summaries: Boolean(this.options.summarizer),
    });
  }

  disconnect(connId: string): void {
    const session = this.sessions.get(connId);
    if (!session) return;
    this.sessions.delete(connId);
    this.leave(session, 'disconnected');
  }

  handleMessage(connId: string, message: ClientMessage): void {
    const session = this.sessions.get(connId);
    if (!session) return;
    switch (message.type) {
      case 'join':
        return this.join(session, message.channel, message.name);
      case 'leave':
        return this.leave(session, 'released');
      case 'ptt_down':
        return this.requestFloor(session);
      case 'ptt_up': {
        const channel = session.channel;
        if (channel?.floor?.speaker === session) this.release(channel, 'released');
        return;
      }
      case 'client_transcript':
        return this.acceptClientTranscript(session, message.transmissionId, message.text);
      case 'catch_up':
        void this.catchUp(session, message.since ?? 0);
        return;
    }
  }

  handleAudio(connId: string, frame: Buffer): void {
    const session = this.sessions.get(connId);
    const channel = session?.channel;
    const tx = channel?.floor;
    // Frames from anyone but the floor holder are dropped. That is normal just after a release.
    if (!session || !channel || !tx || tx.speaker !== session) return;
    if (frame.length === 0 || frame.length % 2 !== 0) return;

    tx.audioBytes += frame.length;
    if (tx.audioBytes > this.audioBudgetBytes) {
      this.release(channel, 'timeout');
      return;
    }
    if (this.options.transcriber) tx.chunks.push(frame);
    for (const peer of channel.sessions) {
      if (peer !== session && !peer.conn.sendAudio(frame)) this.droppedAudioFrames += 1;
    }
  }

  stats() {
    return {
      connections: this.sessions.size,
      channels: this.channels.size,
      droppedAudioFrames: this.droppedAudioFrames,
    };
  }

  listChannels() {
    return [...this.channels.values()].map((channel) => ({
      name: channel.name,
      members: channel.sessions.size,
      talking: channel.floor?.speaker.member?.name ?? null,
    }));
  }

  private join(session: Session, rawChannel: string, rawName: string): void {
    const channelName = rawChannel.trim().toLowerCase();
    const name = rawName.trim().replace(/\s+/g, ' ');
    if (!CHANNEL_PATTERN.test(channelName) || name.length === 0 || name.length > NAME_MAX_CHARS) {
      session.conn.send({
        type: 'error',
        code: 'invalid_join',
        message: `Channel must be 1-32 characters of a-z, 0-9, "-" or "_"; name must be 1-${NAME_MAX_CHARS} characters.`,
      });
      return;
    }
    if (session.channel) this.leave(session, 'released');

    let channel = this.channels.get(channelName);
    if (!channel) {
      channel = { name: channelName, sessions: new Set(), floor: null, history: [] };
      this.channels.set(channelName, channel);
    }
    session.member = { id: session.conn.id, name };
    session.channel = channel;
    channel.sessions.add(session);

    const floor = channel.floor;
    session.conn.send({
      type: 'joined',
      channel: channelName,
      members: this.members(channel),
      floor: floor ? { holder: floor.speaker.member!, transmissionId: floor.id, startedAt: floor.startedAt } : null,
      history: channel.history.slice(-HISTORY_ON_JOIN),
    });
    this.broadcast(channel, { type: 'presence', members: this.members(channel) }, session);
    this.log('join', { channel: channelName, name, members: channel.sessions.size });
  }

  private leave(session: Session, floorReason: ReleaseReason): void {
    session.summary?.abort();
    const channel = session.channel;
    if (!channel) return;
    session.channel = null;
    channel.sessions.delete(session);
    if (channel.floor?.speaker === session) this.release(channel, floorReason);
    this.broadcast(channel, { type: 'presence', members: this.members(channel) });
    // A channel with a log is kept so people who rejoin can catch up.
    if (channel.sessions.size === 0 && channel.history.length === 0) this.channels.delete(channel.name);
    this.log('leave', { channel: channel.name, name: session.member?.name, members: channel.sessions.size });
  }

  private requestFloor(session: Session): void {
    const channel = session.channel;
    if (!channel) {
      session.conn.send({ type: 'error', code: 'not_in_channel', message: 'Join a channel before talking.' });
      return;
    }
    const current = channel.floor;
    if (current) {
      if (current.speaker !== session) {
        session.conn.send({ type: 'floor_denied', holder: current.speaker.member! });
      }
      return;
    }
    const tx: ActiveTransmission = {
      id: randomUUID(),
      speaker: session,
      startedAt: Date.now(),
      audioBytes: 0,
      chunks: [],
      timer: setTimeout(() => this.release(channel, 'timeout'), this.options.maxTalkMs),
    };
    channel.floor = tx;
    session.conn.send({ type: 'floor_granted', transmissionId: tx.id, startedAt: tx.startedAt });
    this.broadcast(channel, { type: 'floor_taken', holder: session.member!, transmissionId: tx.id, startedAt: tx.startedAt }, session);
  }

  private release(channel: Channel, reason: ReleaseReason): void {
    const tx = channel.floor;
    if (!tx) return;
    clearTimeout(tx.timer);
    channel.floor = null;

    const durationMs = Date.now() - tx.startedAt;
    // A button tap with no audio is not worth a log entry.
    const logged = tx.audioBytes > 0;
    const released: ServerMessage = { type: 'floor_released', transmissionId: tx.id, reason, durationMs, logged };
    this.broadcast(channel, released);
    // The speaker has already been removed from the channel if they left or dropped; a closed socket ignores this.
    if (!channel.sessions.has(tx.speaker)) tx.speaker.conn.send(released);

    if (!logged) return;

    const record: Transmission = {
      id: tx.id,
      channel: channel.name,
      speaker: tx.speaker.member!,
      startedAt: tx.startedAt,
      durationMs,
      endReason: reason,
      transcript: null,
    };
    channel.history.push(record);
    if (channel.history.length > this.options.historyLimit) channel.history.shift();
    this.log('transmission', { channel: channel.name, speaker: record.speaker.name, durationMs, reason });

    if (this.options.transcriber && tx.audioBytes >= MIN_TRANSCRIBE_MS * BYTES_PER_MS) {
      void this.transcribe(this.options.transcriber, channel, record, Buffer.concat(tx.chunks));
    }
  }

  private async transcribe(transcriber: Transcriber, channel: Channel, record: Transmission, pcm: Buffer): Promise<void> {
    try {
      const text = (await transcriber.transcribe(pcm, AUDIO.sampleRate)).trim();
      if (text) this.setTranscript(channel, record, text);
    } catch (error) {
      this.log('transcribe_failed', { channel: channel.name, transmissionId: record.id, error: String(error) });
    }
  }

  private acceptClientTranscript(session: Session, transmissionId: string, rawText: string): void {
    const channel = session.channel;
    // With server-side speech-to-text, the server's transcript is the only one.
    if (!channel || this.options.transcriber) return;
    const record = channel.history.find((t) => t.id === transmissionId);
    const text = rawText.trim().slice(0, TRANSCRIPT_MAX_CHARS);
    // People may only transcribe their own words, and only once.
    if (!record || record.speaker.id !== session.conn.id || record.transcript !== null || !text) return;
    this.setTranscript(channel, record, text);
  }

  private setTranscript(channel: Channel, record: Transmission, text: string): void {
    record.transcript = text;
    this.broadcast(channel, {
      type: 'transcript',
      transmissionId: record.id,
      speaker: record.speaker,
      startedAt: record.startedAt,
      text,
    });
  }

  private async catchUp(session: Session, since: number): Promise<void> {
    const { conn, channel, member } = session;
    if (!channel || !member) {
      conn.send({ type: 'error', code: 'not_in_channel', message: 'Join a channel first.' });
      return;
    }
    const summarizer = this.options.summarizer;
    if (!summarizer) {
      conn.send({ type: 'error', code: 'ai_unavailable', message: 'AI summaries are not enabled on this server.' });
      return;
    }
    if (session.summary) {
      conn.send({ type: 'error', code: 'summary_busy', message: 'A summary is already on its way.' });
      return;
    }
    const transmissions = channel.history
      .filter((t) => t.transcript !== null && t.startedAt > since)
      .slice(-SUMMARY_MAX_TRANSMISSIONS);
    if (transmissions.length === 0) {
      conn.send({ type: 'summary_done', count: 0 });
      return;
    }

    const abort = new AbortController();
    session.summary = abort;
    try {
      await summarizer.summarize(
        { channel: channel.name, listener: member.name, transmissions },
        (text) => conn.send({ type: 'summary_delta', text }),
        abort.signal,
      );
      conn.send({ type: 'summary_done', count: transmissions.length });
    } catch (error) {
      if (abort.signal.aborted) return;
      this.log('summary_failed', { channel: channel.name, error: String(error) });
      conn.send({
        type: 'error',
        code: 'summary_failed',
        message: error instanceof SummaryError ? error.message : 'Could not generate a summary.',
      });
    } finally {
      session.summary = null;
    }
  }

  private members(channel: Channel): Member[] {
    return [...channel.sessions].map((s) => s.member!);
  }

  private broadcast(channel: Channel, message: ServerMessage, except?: Session): void {
    for (const session of channel.sessions) {
      if (session !== except) session.conn.send(message);
    }
  }

  private log(event: string, data?: Record<string, unknown>): void {
    this.options.log?.(event, data);
  }
}
