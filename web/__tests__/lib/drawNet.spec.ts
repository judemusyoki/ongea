import { describe, expect, test } from 'vitest'

import { createFakeContext } from '../helpers/fakeContext'
import { drawNet } from '@/lib/drawNet'
import type { MeshFrame, MeshLook } from '@/types/mesh'
import { MESH_LOOKS } from '@/constants/mesh'
import { Theme } from '@/constants/Theme'

const dark = MESH_LOOKS[Theme.DARK] as MeshLook
const retro = MESH_LOOKS[Theme.RETRO] as MeshLook

/** A 72 × 72 window: with the dark theme's 36 px grid that is 4 × 4 knots joined by 24 strands. */
const frame = (patch: Partial<MeshFrame> = {}): MeshFrame => ({
  width: 72,
  height: 72,
  pointer: null,
  ripples: [],
  now: 10,
  ...patch,
})

describe('drawNet', () => {
  test('at rest it draws the whole net once, in the resting colour', () => {
    const { ctx, context, strokes, fills } = createFakeContext()
    drawNet(context, dark, frame())

    expect(ctx.moveTo).toHaveBeenCalledTimes(24)
    expect(ctx.lineTo).toHaveBeenCalledTimes(24)
    expect(strokes).toEqual([dark.rest])
    expect(fills, 'no knots in the dark theme').toEqual([])
  })

  test('at rest the knots sit on the grid, half a step outside the window', () => {
    const { ctx, context } = createFakeContext()
    drawNet(context, dark, frame())
    expect(ctx.moveTo).toHaveBeenNthCalledWith(1, -18, -18)
    expect(ctx.lineTo).toHaveBeenNthCalledWith(1, 18, -18)
  })

  test('the 90s theme marks every knot with a square dot', () => {
    const { ctx, context, fills } = createFakeContext()
    drawNet(context, retro, frame({ width: 64, height: 64 }))

    expect(ctx.fillRect).toHaveBeenCalledTimes(16)
    expect(ctx.fillRect).toHaveBeenNthCalledWith(1, -17, -17, 2, 2)
    expect(new Set(fills)).toEqual(new Set([retro.knots]))
  })

  test('the net lifts and takes the lift colour under the mouse', () => {
    const { ctx, context, strokes } = createFakeContext()
    drawNet(context, dark, frame({ pointer: { x: 36, y: 36 } }))

    const lifted = strokes.filter((colour) => colour.startsWith('rgba(190, 225, 205, '))
    expect(
      lifted.length,
      'strands near the mouse are drawn again in the lift colour',
    ).toBeGreaterThan(0)
    expect(strokes).toHaveLength(1 + lifted.length)
    // The first knot is pushed away from the mouse, up and to the left of where it rests.
    const [x, y] = ctx.moveTo.mock.calls[0] as number[]
    expect(x).toBeLessThan(-18)
    expect(y).toBeLessThan(-18)
  })

  test('a passing wave colours the strands it crosses and lights their knots', () => {
    const { ctx, context, strokes, fills } = createFakeContext()
    drawNet(context, dark, frame({ ripples: [{ x: 36, y: 36, born: 9.9 }] }))

    expect(strokes.some((colour) => colour.startsWith('rgba(255, 125, 71, '))).toBe(true)
    expect(ctx.arc, 'lit knots are round in the dark theme').toHaveBeenCalled()
    expect(fills.every((colour) => colour.startsWith('rgba(255, 125, 71, '))).toBe(true)
  })

  test('lit knots are square in the 90s theme', () => {
    const { ctx, context } = createFakeContext()
    drawNet(context, retro, frame({ ripples: [{ x: 32, y: 32, born: 9.9 }] }))

    expect(ctx.arc).not.toHaveBeenCalled()
    expect(ctx.fillRect.mock.calls.some((box) => box[2] === 4 && box[3] === 4)).toBe(true)
  })

  test('a wave that has travelled past the window leaves the net at rest', () => {
    const { context, strokes } = createFakeContext()
    // 2.5 s at 250 px a second is 625 px out: far beyond a 72 px window.
    drawNet(context, dark, frame({ ripples: [{ x: 36, y: 36, born: 7.5 }] }))
    expect(strokes).toEqual([dark.rest])
  })
})
