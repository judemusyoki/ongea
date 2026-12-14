// React
import { type RefObject, useEffect, useRef } from 'react'

/**
 * True while the keyboard is what moves the focus: from a Tab until the next press of a mouse or finger.
 *
 * A button keeps the focus after it is clicked, and someone using a mouse still expects the space
 * bar to talk. Someone tabbing through the page expects it to press the button they stopped on.
 * The browser's own `:focus-visible` cannot tell the two apart here: it turns true for a clicked
 * button as soon as any key goes down.
 */
export const useTabbing = (): RefObject<boolean> => {
  const tabbing = useRef(false)

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Tab') tabbing.current = true
    }
    const pointer = () => {
      tabbing.current = false
    }
    // Capture, so a handler further down that stops the event cannot hide it from here.
    window.addEventListener('keydown', key, true)
    window.addEventListener('pointerdown', pointer, true)
    return () => {
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('pointerdown', pointer, true)
    }
  }, [])

  return tabbing
}
