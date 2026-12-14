// Types
import type { MeshFrame, MeshLook } from '@/types/mesh'

// Constants
import { POINTER_REACH, RIPPLE_BAND, RIPPLE_LIFE_S, RIPPLE_SPEED } from '@/constants/mesh'

/** Draws one frame of the background net: barely there at rest, lifted under the mouse, and coloured where a wave is passing. */
export const drawNet = (ctx: CanvasRenderingContext2D, look: MeshLook, frame: MeshFrame): void => {
  const { width, height, pointer, ripples, now } = frame
  const { step } = look
  const cols = Math.ceil(width / step) + 2
  const rows = Math.ceil(height / step) + 2
  const size = cols * rows
  const px = new Float32Array(size)
  const py = new Float32Array(size)
  const glow = new Float32Array(size)
  const red = new Float32Array(size)
  const green = new Float32Array(size)
  const blue = new Float32Array(size)

  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const k = j * cols + i
      const x0 = (i - 0.5) * step
      const y0 = (j - 0.5) * step
      let dx = 0
      let dy = 0
      let g = 0
      let r = 0
      let gr = 0
      let b = 0
      if (pointer) {
        const ax = x0 - pointer.x
        const ay = y0 - pointer.y
        const d2 = ax * ax + ay * ay
        const lift = Math.exp(-d2 / (2 * POINTER_REACH * POINTER_REACH))
        const d = Math.sqrt(d2) || 1
        dx += (ax / d) * lift * 2
        dy += (ay / d) * lift * 2
        const f = lift * 0.2
        g += f
        r += look.lift[0] * f
        gr += look.lift[1] * f
        b += look.lift[2] * f
      }
      for (const ripple of ripples) {
        const age = now - ripple.born
        const ax = x0 - ripple.x
        const ay = y0 - ripple.y
        const d = Math.sqrt(ax * ax + ay * ay) || 1
        const off = d - age * RIPPLE_SPEED
        if (off > -RIPPLE_BAND && off < RIPPLE_BAND) {
          const f = Math.cos(((off / RIPPLE_BAND) * Math.PI) / 2) ** 2 * (1 - age / RIPPLE_LIFE_S)
          dx += (ax / d) * f * 8
          dy += (ay / d) * f * 8
          g += f
          r += look.live[0] * f
          gr += look.live[1] * f
          b += look.live[2] * f
        }
      }
      px[k] = x0 + dx
      py[k] = y0 + dy
      glow[k] = g
      red[k] = r
      green[k] = gr
      blue[k] = b
    }
  }

  // The net at rest: barely there.
  ctx.lineWidth = 1
  ctx.strokeStyle = look.rest
  ctx.beginPath()
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const k = j * cols + i
      if (i + 1 < cols) {
        ctx.moveTo(px[k]!, py[k]!)
        ctx.lineTo(px[k + 1]!, py[k + 1]!)
      }
      if (j + 1 < rows) {
        ctx.moveTo(px[k]!, py[k]!)
        ctx.lineTo(px[k + cols]!, py[k + cols]!)
      }
    }
  }
  ctx.stroke()
  if (look.knots) {
    ctx.fillStyle = look.knots
    for (let k = 0; k < size; k += 1) {
      ctx.fillRect(Math.round(px[k]!) - 1, Math.round(py[k]!) - 1, 2, 2)
    }
  }

  // Strands a wave or the pointer is passing through take that colour.
  const strand = (a: number, c: number) => {
    const sum = glow[a]! + glow[c]!
    if (sum < 0.06) return
    const colour = [red, green, blue]
      .map((channel) => Math.round((channel[a]! + channel[c]!) / sum))
      .join(', ')
    ctx.strokeStyle = `rgba(${colour}, ${Math.min(0.7, (sum / 2) * 0.75).toFixed(3)})`
    ctx.beginPath()
    ctx.moveTo(px[a]!, py[a]!)
    ctx.lineTo(px[c]!, py[c]!)
    ctx.stroke()
  }
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const k = j * cols + i
      if (i + 1 < cols) strand(k, k + 1)
      if (j + 1 < rows) strand(k, k + cols)
      const g = glow[k]!
      if (g > 0.08) {
        const colour = [red, green, blue].map((channel) => Math.round(channel[k]! / g)).join(', ')
        ctx.fillStyle = `rgba(${colour}, ${Math.min(0.9, g).toFixed(3)})`
        if (look.knots) {
          ctx.fillRect(Math.round(px[k]!) - 2, Math.round(py[k]!) - 2, 4, 4)
        } else {
          ctx.beginPath()
          ctx.arc(px[k]!, py[k]!, 1.2 + Math.min(1.6, g * 1.6), 0, Math.PI * 2)
          ctx.fill()
        }
      }
    }
  }
}
