import { describe, expect, test } from 'vitest'

import { createFakeContext } from '../helpers/fakeContext'
import { drawReach } from '@/lib/drawReach'
import type { MeshLook, MeshReach } from '@/types/mesh'
import { MESH_LOOKS } from '@/constants/mesh'
import { Theme } from '@/constants/Theme'

const dark = MESH_LOOKS[Theme.DARK] as MeshLook
const light = MESH_LOOKS[Theme.LIGHT] as MeshLook

const reach = (patch: Partial<MeshReach> = {}): MeshReach => ({
  from: { x: 200, y: 300 },
  to: [
    { x: 100, y: 50 },
    { x: 300, y: 50 },
  ],
  radius: 100,
  voice: 0,
  dashOffset: -46,
  ...patch,
})

describe('drawReach', () => {
  test('runs a dashed line from the talk button to everyone who hears me', () => {
    const { ctx, context, strokes } = createFakeContext()
    drawReach(context, dark, reach())

    expect(ctx.moveTo).toHaveBeenCalledTimes(2)
    expect(ctx.moveTo).toHaveBeenCalledWith(200, 300)
    expect(ctx.lineTo).toHaveBeenCalledWith(100, 50)
    expect(ctx.lineTo).toHaveBeenCalledWith(300, 50)
    expect(strokes).toEqual(['rgba(255, 125, 71, 0.55)'])
    expect(ctx.lineDashOffset).toBe(-46)
  })

  test('puts the dashes back to a solid line afterwards', () => {
    const { ctx, context } = createFakeContext()
    drawReach(context, dark, reach())
    expect(ctx.setLineDash).toHaveBeenNthCalledWith(1, [4, 9])
    expect(ctx.setLineDash).toHaveBeenLastCalledWith([])
  })

  test('draws no lines when nobody else is on the channel, only the glow', () => {
    const { ctx, context } = createFakeContext()
    drawReach(context, dark, reach({ to: [] }))
    expect(ctx.lineTo).not.toHaveBeenCalled()
    expect(ctx.fill).toHaveBeenCalledTimes(1)
  })

  test('the glow round the button swells with my voice', () => {
    const quiet = createFakeContext()
    drawReach(quiet.context, dark, reach({ voice: 0 }))
    expect(quiet.ctx.createRadialGradient).toHaveBeenCalledWith(200, 300, 92, 200, 300, 130)
    expect(quiet.ctx.arc).toHaveBeenCalledWith(200, 300, 130, 0, Math.PI * 2)

    const loud = createFakeContext()
    drawReach(loud.context, dark, reach({ voice: 1 }))
    expect(loud.ctx.createRadialGradient).toHaveBeenCalledWith(200, 300, 92, 200, 300, 160)
  })

  test("uses the theme's on-air colour, fading to nothing at the edge", () => {
    const { context, strokes, gradient } = createFakeContext()
    drawReach(context, light, reach())
    expect(strokes).toEqual(['rgba(226, 87, 28, 0.55)'])
    expect(gradient.addColorStop).toHaveBeenCalledWith(0, 'rgba(226, 87, 28, 0.34)')
    expect(gradient.addColorStop).toHaveBeenCalledWith(1, 'rgba(226, 87, 28, 0)')
  })
})
