// Lib
import { isAndroid } from '@/lib/isAndroid'

// Types
import type { PointerShape } from '@/types/talk'

/**
 * True when a pointer press was made up by a screen reader instead of coming from a finger or a mouse.
 *
 * A screen reader "activates" a button: it sends a press and a release in the same instant, which
 * can never hold the talk button down. Those presses are told apart by their size, since nothing
 * touched the screen: no size at all, or on Android a one-pixel mouse press with no pressure.
 */
export const isVirtualPointer = (event: PointerShape): boolean => {
  if (!isAndroid()) return event.width === 0 && event.height === 0
  return (
    event.width === 1 &&
    event.height === 1 &&
    event.pressure === 0 &&
    event.detail === 0 &&
    event.pointerType === 'mouse'
  )
}
