import { vi } from 'vitest'

/**
 * Stands in for a canvas's 2D context, which jsdom does not have. Every drawing call is a spy, and
 * `strokes` and `fills` hold the colour that was set when each stroke and fill was made.
 */
export const createFakeContext = () => {
  const strokes: string[] = []
  const fills: string[] = []
  const gradient = { addColorStop: vi.fn() }
  const ctx = {
    lineWidth: 0,
    lineDashOffset: 0,
    strokeStyle: '' as string | object,
    fillStyle: '' as string | object,
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    setLineDash: vi.fn(),
    createRadialGradient: vi.fn(() => gradient),
    stroke: vi.fn(() => {
      strokes.push(String(ctx.strokeStyle))
    }),
    fill: vi.fn(() => {
      fills.push(String(ctx.fillStyle))
    }),
    fillRect: vi.fn((..._box: number[]) => {
      fills.push(String(ctx.fillStyle))
    }),
  }
  return { ctx, context: ctx as unknown as CanvasRenderingContext2D, strokes, fills, gradient }
}
