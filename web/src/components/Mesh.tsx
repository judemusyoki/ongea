// React
import { type FC, useEffect, useRef } from 'react'

// Lib
import { drawNet } from '@/lib/drawNet'
import { drawReach } from '@/lib/drawReach'
import { getCentre } from '@/lib/getCentre'

// Types
import type { Point, Ripple } from '@/types/mesh'

// Constants
import {
  DASH_SPEED,
  MAX_PIXEL_RATIO,
  MESH_LOOKS,
  RIPPLE_EVERY_S,
  RIPPLE_LIFE_S,
} from '@/constants/mesh'
import type { Theme } from '@/constants/Theme'

type MeshProps = {
  theme: Theme
  /** True while I am on air. */
  live: boolean
}

/**
 * The net behind every screen. It reacts to two things only: the mouse lifts it gently where it is,
 * and while I hold the talk button waves leave the button and a line runs to everyone who hears me.
 * Someone else talking does not touch it. When nothing is happening it does not redraw.
 */
const Mesh: FC<MeshProps> = ({ theme, live }) => {
  const ref = useRef<HTMLCanvasElement>(null)
  // The drawing loop outlives any one render, so it reads whether I am on air from here.
  const onAir = useRef(live)

  useEffect(() => {
    onAir.current = live
  }, [live])

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    const look = MESH_LOOKS[theme]
    if (!canvas || !ctx || !look) return

    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let pointer: Point | null = null
    let ripples: Ripple[] = []
    let lastRipple = 0
    let wasLive = false
    let stale = true
    let frame = 0

    const markStale = () => {
      stale = true
    }
    const move = (event: PointerEvent) => {
      // A finger leaves no hover behind, so the net would stay lifted where it last touched.
      if (event.pointerType === 'touch') return
      pointer = { x: event.clientX, y: event.clientY }
      stale = true
    }
    const leave = () => {
      pointer = null
      stale = true
    }

    const draw = () => {
      frame = requestAnimationFrame(draw)
      const talking = onAir.current
      if (talking !== wasLive) stale = true
      wasLive = talking
      if (!stale && !talking && ripples.length === 0) return
      stale = false

      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (!width || !height) return
      const dpr = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1)
      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr)
        canvas.height = Math.round(height * dpr)
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, width, height)

      const now = performance.now() / 1000
      const button = talking ? document.querySelector<HTMLElement>('.talk') : null
      const talk = button ? getCentre(button) : null

      if (talk && !calm && now - lastRipple > RIPPLE_EVERY_S) {
        lastRipple = now
        ripples.push({ ...talk, born: now })
      }
      ripples = ripples.filter((ripple) => now - ripple.born < RIPPLE_LIFE_S)

      drawNet(ctx, look, { width, height, pointer, ripples, now })
      if (!talk || !button) return

      drawReach(ctx, look, {
        from: talk,
        to: [...document.querySelectorAll('[data-node]')].map(getCentre),
        radius: button.offsetWidth / 2,
        // TalkButton publishes the loudness as --level.
        voice: calm ? 0.5 : Math.min(1, Number(button.style.getPropertyValue('--level')) || 0),
        dashOffset: calm ? 0 : -now * DASH_SPEED,
      })
    }

    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('resize', markStale)
    window.addEventListener('blur', leave)
    document.documentElement.addEventListener('pointerleave', leave)
    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('resize', markStale)
      window.removeEventListener('blur', leave)
      document.documentElement.removeEventListener('pointerleave', leave)
    }
  }, [theme])

  return <canvas ref={ref} className='mesh' aria-hidden='true' data-testid='mesh' />
}

export default Mesh
