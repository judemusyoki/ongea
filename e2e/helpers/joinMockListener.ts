import type { ClientMessage, ServerMessage } from '@ongea/shared/types'

/** Someone on a channel who is not a browser: a bare socket that joins, listens and can hold the floor. */
export type MockListener = {
  name: string
  /** Asks for the floor. True once on air, where it keeps sending silence; false if someone else has it. */
  startTalking: () => Promise<boolean>
  /** Gives the floor back. Does nothing when not talking. */
  stopTalking: () => void
  leave: () => void
}

/** How often a real microphone sends a frame. */
const FRAME_MS = 40
/** One frame of silence in the wire format: 40 ms at 16 kHz, mono, 16-bit. */
const SILENCE = new Int16Array(640).buffer

/** Joins `channel` on the server at `server` (an http or ws address, with or without `/ws`) under `name`. */
export const joinMockListener = (
  server: string,
  channel: string,
  name: string,
): Promise<MockListener> => {
  const base = server.replace(/^http/, 'ws').replace(/\/+$/, '').replace(/\/ws$/, '')
  const url = `${base}/ws`

  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url)
    const send = (message: ClientMessage) => socket.send(JSON.stringify(message))
    let answer: ((granted: boolean) => void) | null = null
    let sending: ReturnType<typeof setInterval> | undefined

    const stopSending = () => {
      clearInterval(sending)
      sending = undefined
    }
    const stopTalking = () => {
      if (sending === undefined) return
      stopSending()
      send({ type: 'ptt_up' })
    }
    const listener: MockListener = {
      name,
      startTalking: async () => {
        const granted = new Promise<boolean>((settle) => (answer = settle))
        send({ type: 'ptt_down' })
        if (!(await granted)) return false
        sending = setInterval(() => socket.send(SILENCE), FRAME_MS)
        return true
      },
      stopTalking,
      leave: () => {
        stopSending()
        socket.close()
      },
    }

    socket.onmessage = (event) => {
      if (typeof event.data !== 'string') return
      const message = JSON.parse(event.data) as ServerMessage
      switch (message.type) {
        case 'welcome':
          send({ type: 'join', channel, name })
          return
        case 'joined':
          resolve(listener)
          return
        case 'floor_granted':
          answer?.(true)
          return
        case 'floor_denied':
          answer?.(false)
          return
        case 'floor_released':
          // The server takes the floor back at the time limit; stop sending into a closed turn.
          stopSending()
          return
        case 'error':
          reject(new Error(`${name}: ${message.message}`))
          return
      }
    }
    socket.onerror = () => reject(new Error(`Could not reach ${url}. Is the server running?`))
  })
}
