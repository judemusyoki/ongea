// Types
import type { MeshLook, MeshReach } from '@/types/mesh'

/** Draws what talking adds to the net: a dashed line from the talk button to everyone who hears me, and a glow round the button that swells with my voice. */
export const drawReach = (
  ctx: CanvasRenderingContext2D,
  look: MeshLook,
  reach: MeshReach,
): void => {
  const { from, to, radius, voice, dashOffset } = reach
  const tint = look.live.join(', ')

  ctx.strokeStyle = `rgba(${tint}, 0.55)`
  ctx.lineWidth = 1.5
  ctx.setLineDash([4, 9])
  ctx.lineDashOffset = dashOffset
  ctx.beginPath()
  for (const listener of to) {
    ctx.moveTo(from.x, from.y)
    ctx.lineTo(listener.x, listener.y)
  }
  ctx.stroke()
  ctx.setLineDash([])

  const edge = radius * (1.3 + 0.3 * voice)
  const halo = ctx.createRadialGradient(from.x, from.y, radius * 0.92, from.x, from.y, edge)
  halo.addColorStop(0, `rgba(${tint}, 0.34)`)
  halo.addColorStop(1, `rgba(${tint}, 0)`)
  ctx.fillStyle = halo
  ctx.beginPath()
  ctx.arc(from.x, from.y, edge, 0, Math.PI * 2)
  ctx.fill()
}
