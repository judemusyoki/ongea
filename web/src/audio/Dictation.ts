// Lib
import { getRecognitionCtor } from '@/lib/getRecognitionCtor'

// Types
import type { Recognition } from '@/types/dictation'

// Constants
import { DICTATION_STOP_TIMEOUT_MS } from '@/constants/dictation'

/**
 * Speech-to-text in the browser (the Web Speech API), used while the server has no
 * speech-to-text of its own. Chrome, Edge and Safari have it; Firefox does not.
 * In Chrome the audio is sent to Google for recognition.
 *
 * Listens from construction until `stop()`, for one transmission.
 */
export class Dictation {
  private recognition: Recognition | null = null
  private finals = ''
  private interim = ''
  private ended = false
  private onEnded: (() => void) | null = null

  constructor(onText: (text: string) => void) {
    const Ctor = getRecognitionCtor()
    if (!Ctor) return
    const recognition = new Ctor()
    recognition.lang = navigator.language || 'en-US'
    recognition.continuous = true
    recognition.interimResults = true
    recognition.onresult = (event) => {
      let interim = ''
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i]
        const text = result?.[0]?.transcript ?? ''
        if (result?.isFinal) this.finals += text
        else interim += text
      }
      this.interim = interim
      onText(this.text())
    }
    recognition.onend = () => {
      this.ended = true
      this.onEnded?.()
    }
    // An error is always followed by `end`.
    recognition.onerror = () => {}
    try {
      recognition.start()
      this.recognition = recognition
    } catch {
      this.ended = true
    }
  }

  /** Stops listening and resolves with everything heard, once the recogniser has finished its last phrase. */
  async stop(): Promise<string> {
    if (this.recognition && !this.ended) {
      const ended = new Promise<void>((resolve) => {
        this.onEnded = resolve
      })
      try {
        this.recognition.stop()
      } catch {
        return this.text()
      }
      await Promise.race([
        ended,
        new Promise((resolve) => setTimeout(resolve, DICTATION_STOP_TIMEOUT_MS)),
      ])
    }
    return this.text()
  }

  abort(): void {
    try {
      this.recognition?.abort()
    } catch {
      // Already stopped.
    }
  }

  private text(): string {
    return `${this.finals} ${this.interim}`.replace(/\s+/g, ' ').trim()
  }
}
