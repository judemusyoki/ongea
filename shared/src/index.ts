/**
 * Wire protocol shared by the server and the web client.
 *
 * One WebSocket per client carries two kinds of frame:
 *  - text frames: JSON control messages (the unions below)
 *  - binary frames: raw audio in the AUDIO format, with no header. Only the
 *    current floor holder may send them; the server relays them to everyone
 *    else in the channel, who know the speaker from the last `floor_taken`.
 */

export const AUDIO = {
  sampleRate: 16_000,
  channels: 1,
  /** Signed 16-bit little-endian PCM. */
  format: 'pcm_s16le',
} as const;

export interface Member {
  id: string;
  name: string;
}

/** Why a transmission ended. */
export type ReleaseReason = 'released' | 'timeout' | 'disconnected';

/** One push-to-talk transmission, as kept in a channel's log. */
export interface Transmission {
  id: string;
  channel: string;
  speaker: Member;
  /** Unix epoch milliseconds. */
  startedAt: number;
  durationMs: number;
  endReason: ReleaseReason;
  /** Null until transcribed (and forever, if transcription is unavailable). */
  transcript: string | null;
}

export type ClientMessage =
  | { type: 'join'; channel: string; name: string }
  | { type: 'leave' }
  /** Ask for the floor. Answered with `floor_granted` or `floor_denied`. */
  | { type: 'ptt_down' }
  /** Give the floor back. */
  | { type: 'ptt_up' }
  /**
   * The speaker's own transcript of a transmission they just made, for when
   * the server has no speech-to-text (`welcome.transcription === 'client'`).
   */
  | { type: 'client_transcript'; transmissionId: string; text: string }
  /**
   * Ask for an AI summary of transcribed transmissions that started after
   * `since` (epoch ms; omit for the whole log). Answered with a stream of
   * `summary_delta` messages and one `summary_done`.
   */
  | { type: 'catch_up'; since?: number };

export type ErrorCode =
  | 'bad_message'
  | 'invalid_join'
  | 'not_in_channel'
  | 'ai_unavailable'
  | 'summary_busy'
  | 'summary_failed';

export type ServerMessage =
  /** First message on every connection. */
  | {
      type: 'welcome';
      userId: string;
      audio: typeof AUDIO;
      /** The server takes the floor back after this long. */
      maxTalkMs: number;
      /** Who produces transcripts: the server, or each speaker's client. */
      transcription: 'server' | 'client';
      /** Whether `catch_up` is available. */
      summaries: boolean;
    }
  | {
      type: 'joined';
      channel: string;
      members: Member[];
      /** Set when someone is already talking. */
      floor: { holder: Member; transmissionId: string; startedAt: number } | null;
      /** Most recent transmissions, oldest first. */
      history: Transmission[];
    }
  /** The channel's full member list, sent whenever it changes. */
  | { type: 'presence'; members: Member[] }
  /** To the requester: you have the floor, start sending audio. */
  | { type: 'floor_granted'; transmissionId: string; startedAt: number }
  /** To the requester: someone else is talking. */
  | { type: 'floor_denied'; holder: Member }
  /** To everyone else: `holder` is talking; binary frames that follow are theirs. */
  | { type: 'floor_taken'; holder: Member; transmissionId: string; startedAt: number }
  /** To the whole channel, the speaker included. `logged` is false for a tap that carried no audio. */
  | { type: 'floor_released'; transmissionId: string; reason: ReleaseReason; durationMs: number; logged: boolean }
  | { type: 'transcript'; transmissionId: string; speaker: Member; startedAt: number; text: string }
  | { type: 'summary_delta'; text: string }
  /** `count` is how many transmissions were summarised; 0 means there was nothing to summarise. */
  | { type: 'summary_done'; count: number }
  | { type: 'error'; code: ErrorCode; message: string };
