// Types
import type { Point } from '@/types/mesh'

/** Tells the stylesheet where on a button its ink starts from, or drains to: a point in the window, kept inside the button. */
export const setWashOrigin = (button: HTMLElement, point: Point): void => {
  const box = button.getBoundingClientRect()
  const x = Math.min(box.width, Math.max(0, point.x - box.left))
  const y = Math.min(box.height, Math.max(0, point.y - box.top))
  button.style.setProperty('--wash-x', `${Math.round(x)}px`)
  button.style.setProperty('--wash-y', `${Math.round(y)}px`)
}
