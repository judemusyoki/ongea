/** A colour as red, green and blue, each 0 to 255. */
export type Rgb = readonly [number, number, number]

/** How the background net is drawn in one theme. */
export type MeshLook = {
  /** Grid spacing in pixels. */
  step: number
  /** The net at rest. */
  rest: string
  /** Square dots at every knot, or none. */
  knots: string | null
  /** Colour the net takes under the pointer. */
  lift: Rgb
  /** Colour of everything that happens while I talk. */
  live: Rgb
}

/** A position on the page, in CSS pixels. */
export type Point = {
  x: number
  y: number
}

/** A wave that left the talk button at `born` (seconds on the page clock). */
export type Ripple = Point & {
  born: number
}

/** What the net is reacting to in one frame. */
export type MeshFrame = {
  width: number
  height: number
  /** Where the mouse is, if it is over the page. */
  pointer: Point | null
  ripples: Ripple[]
  /** Seconds on the page clock. */
  now: number
}

/** What talking adds to one frame. */
export type MeshReach = {
  /** The centre of the talk button. */
  from: Point
  /** The centre of everyone who hears me. */
  to: Point[]
  /** The talk button's radius in pixels. */
  radius: number
  /** How loud I am, 0 to 1. */
  voice: number
  /** How far along the dashes have run, in pixels. */
  dashOffset: number
}
