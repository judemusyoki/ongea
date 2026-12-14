// Lib
import { measureLevel } from '@/lib/measureLevel'

// Constants
import { AUDIO } from '@ongea/shared/constants/Audio'
import {
  JITTER_BUFFER_SEC,
  LEVEL_DECAY,
  PLAYHEAD_SLACK_SEC,
  TONES,
  WORKLET_URL,
} from '@/constants/audio'
import type { Tone } from '@/constants/Tone'

/** Microphone capture and speaker playback for one browser tab. */
export class AudioEngine {
  /** Called with each 40 ms frame of 16 kHz PCM while capturing. */
  onFrame: ((frame: ArrayBuffer) => void) | null = null

  private captureCtx: AudioContext | null = null
  private playCtx: AudioContext | null = null
  private stream: MediaStream | null = null
  private worklet: AudioWorkletNode | null = null
  private playhead = 0
  private level = 0

  /** Creates the audio contexts. Browsers only allow this from a click or key press. */
  async start(): Promise<void> {
    if (!this.playCtx) {
      try {
        // Matching the wire rate means incoming frames play back without resampling.
        this.playCtx = new AudioContext({
          sampleRate: AUDIO.sampleRate,
          latencyHint: 'interactive',
        })
      } catch {
        this.playCtx = new AudioContext({ latencyHint: 'interactive' })
      }
    }
    await this.playCtx.resume()
  }

  /** Asks for the microphone. Resolves false if the user refuses or there is none. */
  async enableMic(): Promise<boolean> {
    if (this.worklet) return true
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })
      // The mic runs at the device's own rate; the worklet downsamples.
      const ctx = new AudioContext({ latencyHint: 'interactive' })
      await ctx.audioWorklet.addModule(WORKLET_URL)
      const worklet = new AudioWorkletNode(ctx, 'capture')
      worklet.port.onmessage = (event: MessageEvent<ArrayBuffer>) => {
        this.bumpLevel(event.data)
        this.onFrame?.(event.data)
      }
      // Routed to the output through a muted gain so every browser keeps pulling audio through it.
      const mute = ctx.createGain()
      mute.gain.value = 0
      ctx
        .createMediaStreamSource(this.stream)
        .connect(worklet)
        .connect(mute)
        .connect(ctx.destination)
      await ctx.resume()
      this.captureCtx = ctx
      this.worklet = worklet
      return true
    } catch {
      this.releaseMic()
      return false
    }
  }

  setCapturing(on: boolean): void {
    this.worklet?.port.postMessage(on ? 'start' : 'stop')
  }

  /** Queues one frame of incoming PCM for playback. */
  play(frame: ArrayBuffer): void {
    const ctx = this.playCtx
    if (!ctx || frame.byteLength < 2) return
    const pcm = new Int16Array(frame, 0, Math.floor(frame.byteLength / 2))
    const buffer = ctx.createBuffer(1, pcm.length, AUDIO.sampleRate)
    const samples = buffer.getChannelData(0)
    for (let i = 0; i < pcm.length; i += 1) samples[i] = pcm[i]! / 0x8000

    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(ctx.destination)
    // After a gap (a new transmission, or a network stall) start a fresh jitter buffer.
    if (this.playhead < ctx.currentTime + PLAYHEAD_SLACK_SEC) {
      this.playhead = ctx.currentTime + JITTER_BUFFER_SEC
    }
    source.start(this.playhead)
    this.playhead += buffer.duration
    this.bumpLevel(frame)
  }

  tone(kind: Tone): void {
    const ctx = this.playCtx
    if (!ctx) return
    for (const beep of TONES[kind]) {
      const start = ctx.currentTime + beep.at
      const end = start + beep.ms / 1000
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.frequency.value = beep.hz
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.0001, end)
      osc.connect(gain).connect(ctx.destination)
      osc.start(start)
      osc.stop(end + 0.02)
    }
  }

  /** Current loudness, 0 to 1, of whatever is being sent or heard. Decays on each read; call once per animation frame. */
  readLevel(): number {
    const value = this.level
    this.level *= LEVEL_DECAY
    return value
  }

  releaseMic(): void {
    this.stream?.getTracks().forEach((track) => track.stop())
    void this.captureCtx?.close()
    this.stream = null
    this.captureCtx = null
    this.worklet = null
  }

  private bumpLevel(frame: ArrayBuffer): void {
    this.level = Math.max(this.level, measureLevel(frame))
  }
}
