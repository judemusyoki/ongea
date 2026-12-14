// Runs on the audio thread. While active, downsamples the microphone to 16 kHz mono
// and posts 40 ms frames of signed 16-bit PCM to the main thread.
const TARGET_RATE = 16000
const FRAME_SAMPLES = 640

class CaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super()
    // `sampleRate` is the context's rate, usually 44.1 or 48 kHz.
    this.ratio = sampleRate / TARGET_RATE
    this.active = false
    this.reset()
    this.port.onmessage = (event) => {
      this.active = event.data === 'start'
      this.reset()
    }
  }

  reset() {
    this.sum = 0
    this.count = 0
    this.phase = 0
    this.frame = new Int16Array(FRAME_SAMPLES)
    this.filled = 0
  }

  process(inputs) {
    const input = inputs[0] && inputs[0][0]
    if (!this.active || !input) return true

    for (let i = 0; i < input.length; i += 1) {
      // Averaging each window of input samples is a cheap low-pass filter before decimating.
      this.sum += input[i]
      this.count += 1
      this.phase += 1
      if (this.phase < this.ratio) continue
      this.phase -= this.ratio

      const sample = Math.max(-1, Math.min(1, this.sum / this.count))
      this.frame[this.filled] = sample < 0 ? sample * 0x8000 : sample * 0x7fff
      this.filled += 1
      this.sum = 0
      this.count = 0

      if (this.filled === FRAME_SAMPLES) {
        const out = this.frame.buffer
        this.port.postMessage(out, [out])
        this.frame = new Int16Array(FRAME_SAMPLES)
        this.filled = 0
      }
    }
    return true
  }
}

registerProcessor('capture', CaptureProcessor)
