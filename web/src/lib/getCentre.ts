// Types
import type { Point } from '@/types/mesh'

/** The middle of an element, in the window's coordinates. */
export const getCentre = (element: Element): Point => {
  const box = element.getBoundingClientRect()
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
}
