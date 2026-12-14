import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { createFakeContext } from '../helpers/fakeContext'

import Mesh from '@/components/Mesh'
import { Theme } from '@/constants/Theme'

let fake: ReturnType<typeof createFakeContext>
let frames: FrameRequestCallback[]
let now: number

/** Runs the animation frame the component asked for, as the browser would. */
const nextFrame = () => {
  const callback = frames.shift()
  if (!callback) throw new Error('No animation frame was asked for')
  callback(now)
}

beforeEach(() => {
  fake = createFakeContext()
  frames = []
  now = 10_000
  // jsdom has neither a canvas to draw on nor a layout to size it from.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(fake.context)
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(72)
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(72)
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback))
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('Mesh', () => {
  test('is a canvas behind the page that screen readers skip', () => {
    render(<Mesh theme={Theme.DARK} live={false} />)
    expect(screen.getByTestId('mesh').tagName).toBe('CANVAS')
    expect(screen.getByTestId('mesh')).toHaveAttribute('aria-hidden', 'true')
  })

  test('draws the net once, then leaves it alone while nothing happens', () => {
    render(<Mesh theme={Theme.DARK} live={false} />)
    nextFrame()
    expect(fake.ctx.clearRect).toHaveBeenCalledTimes(1)
    expect(fake.ctx.clearRect).toHaveBeenCalledWith(0, 0, 72, 72)
    expect(fake.strokes).toEqual(['rgba(150, 185, 165, 0.075)'])

    nextFrame()
    nextFrame()
    expect(fake.ctx.clearRect, 'nothing changed, so nothing is redrawn').toHaveBeenCalledTimes(1)
  })

  test('the basic theme has no net at all', () => {
    render(<Mesh theme={Theme.BASIC} live={false} />)
    expect(frames).toHaveLength(0)
    expect(fake.ctx.clearRect).not.toHaveBeenCalled()
  })

  test('redraws under the mouse, and again when it leaves', async () => {
    const user = userEvent.setup()
    render(<Mesh theme={Theme.DARK} live={false} />)
    nextFrame()

    await user.pointer({ target: document.body, coords: { clientX: 36, clientY: 36 } })
    nextFrame()
    expect(fake.ctx.clearRect).toHaveBeenCalledTimes(2)
    expect(fake.strokes.some((colour) => colour.startsWith('rgba(190, 225, 205, '))).toBe(true)

    const before = fake.strokes.length
    // user-event has no way to take focus away from the whole window.
    fireEvent.blur(window)
    nextFrame()
    expect(fake.ctx.clearRect).toHaveBeenCalledTimes(3)
    expect(fake.strokes.slice(before), 'back to the net at rest').toEqual([
      'rgba(150, 185, 165, 0.075)',
    ])
  })

  test('ignores a finger, which leaves no hover behind', () => {
    render(<Mesh theme={Theme.DARK} live={false} />)
    nextFrame()
    // user-event only moves a touch pointer as part of a press, which other handlers would see too.
    fireEvent.pointerMove(window, { pointerType: 'touch', clientX: 36, clientY: 36 })
    nextFrame()
    expect(fake.ctx.clearRect).toHaveBeenCalledTimes(1)
  })

  test('redraws when the window changes size', () => {
    render(<Mesh theme={Theme.DARK} live={false} />)
    nextFrame()
    // user-event has no way to resize the window.
    fireEvent(window, new Event('resize'))
    nextFrame()
    expect(fake.ctx.clearRect).toHaveBeenCalledTimes(2)
  })

  test('while I am on air, waves leave the talk button and a line runs to each listener', () => {
    const { rerender } = render(
      <>
        <button className='talk' />
        <span data-node />
        <span data-node />
        <Mesh theme={Theme.DARK} live={false} />
      </>,
    )
    nextFrame()
    expect(fake.ctx.setLineDash).not.toHaveBeenCalled()

    rerender(
      <>
        <button className='talk' />
        <span data-node />
        <span data-node />
        <Mesh theme={Theme.DARK} live />
      </>,
    )
    nextFrame()
    expect(fake.ctx.setLineDash).toHaveBeenCalledWith([4, 9])
    expect(fake.ctx.createRadialGradient).toHaveBeenCalledTimes(1)
    expect(fake.strokes).toContain('rgba(255, 125, 71, 0.55)')

    // It keeps moving for as long as I hold the button.
    now += 16
    nextFrame()
    expect(fake.ctx.createRadialGradient).toHaveBeenCalledTimes(2)
  })

  test('after I let go the waves run out, then the net goes still again', () => {
    const { rerender } = render(
      <>
        <button className='talk' />
        <Mesh theme={Theme.DARK} live />
      </>,
    )
    nextFrame()
    rerender(
      <>
        <button className='talk' />
        <Mesh theme={Theme.DARK} live={false} />
      </>,
    )

    now += 1_000
    nextFrame()
    const whileFading = fake.ctx.clearRect.mock.calls.length
    expect(whileFading, 'the last wave is still travelling').toBe(2)
    expect(fake.ctx.createRadialGradient, 'no glow once off air').toHaveBeenCalledTimes(1)

    now += 3_000
    nextFrame()
    nextFrame()
    expect(fake.ctx.clearRect, 'one last frame clears the wave').toHaveBeenCalledTimes(3)
  })

  test('stands still for someone who asked for less motion', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList)
    render(
      <>
        <button className='talk' />
        <Mesh theme={Theme.DARK} live />
      </>,
    )
    nextFrame()
    expect(fake.ctx.lineDashOffset, 'the dashes do not run').toBe(0)
    expect(
      fake.strokes.filter((colour) => colour.startsWith('rgba(255, 125, 71, ')),
      'no waves: only the line and glow say I am on air',
    ).toEqual(['rgba(255, 125, 71, 0.55)'])
  })

  test('changing theme redraws the net in the new look', () => {
    const { rerender } = render(<Mesh theme={Theme.DARK} live={false} />)
    nextFrame()
    expect(fake.ctx.fillRect).not.toHaveBeenCalled()

    rerender(<Mesh theme={Theme.RETRO} live={false} />)
    expect(cancelAnimationFrame).toHaveBeenCalledTimes(1)
    frames.splice(0, frames.length - 1)
    nextFrame()
    expect(fake.ctx.fillRect, 'the 90s net has square knots').toHaveBeenCalled()
  })

  test('stops drawing and listening once removed', async () => {
    const user = userEvent.setup()
    const stopListening = vi.spyOn(window, 'removeEventListener')
    const { unmount } = render(<Mesh theme={Theme.DARK} live={false} />)
    nextFrame()
    unmount()
    expect(cancelAnimationFrame).toHaveBeenCalledTimes(1)
    expect(stopListening.mock.calls.map(([type]) => type)).toEqual(
      expect.arrayContaining(['pointermove', 'resize', 'blur']),
    )

    // Even if a frame that was already on its way still runs, the mouse no longer reaches the net.
    await user.pointer({ target: document.body, coords: { clientX: 36, clientY: 36 } })
    nextFrame()
    expect(fake.ctx.clearRect).toHaveBeenCalledTimes(1)
  })
})
