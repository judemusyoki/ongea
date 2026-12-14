// Types
import type { MeshLook } from '@/types/mesh'

// Constants
import { Theme } from '@/constants/Theme'

/** The background net in each theme. The basic theme has a plain background. */
export const MESH_LOOKS: Record<Theme, MeshLook | null> = {
  [Theme.DARK]: {
    step: 36,
    rest: 'rgba(150, 185, 165, 0.075)',
    knots: null,
    lift: [190, 225, 205],
    live: [255, 125, 71],
  },
  [Theme.LIGHT]: {
    step: 36,
    rest: 'rgba(20, 50, 35, 0.07)',
    knots: null,
    lift: [40, 95, 68],
    live: [226, 87, 28],
  },
  [Theme.RETRO]: {
    step: 32,
    rest: 'rgba(205, 205, 255, 0.06)',
    knots: 'rgba(205, 205, 255, 0.2)',
    lift: [215, 215, 255],
    live: [255, 125, 71],
  },
  [Theme.BASIC]: null,
}

/** While I talk, a new wave leaves the talk button this often. */
export const RIPPLE_EVERY_S = 0.42
/** How long a wave lasts before it has faded out. */
export const RIPPLE_LIFE_S = 2.8
/** How fast a wave travels, in pixels a second. */
export const RIPPLE_SPEED = 250
/** Half the width of a wave, in pixels. */
export const RIPPLE_BAND = 70
/** How far from the mouse the net lifts, in pixels. */
export const POINTER_REACH = 80
/** How fast the dashes run along the line to each listener, in pixels a second. */
export const DASH_SPEED = 46
/** The sharpest the canvas is drawn, in device pixels per CSS pixel. */
export const MAX_PIXEL_RATIO = 2
