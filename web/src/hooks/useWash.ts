// React
import { useEffect } from 'react'

// Lib
import { setWashOrigin } from '@/lib/setWashOrigin'

// Constants
import { WASH_SELECTOR } from '@/constants/wash'

/**
 * Makes a button's ink start where the pointer came onto it, and drain towards where the pointer
 * went when it left. One listener for the whole page, so no button needs its own.
 */
export const useWash = (): void => {
  useEffect(() => {
    // The button the pointer is over now, if it is over one.
    let over: HTMLElement | null = null

    const track = (event: PointerEvent) => {
      const button =
        event.target instanceof Element ? event.target.closest<HTMLElement>(WASH_SELECTOR) : null
      // Still on the same button (or still on none): moving across its label changes nothing.
      if (button === over) return
      const point = { x: event.clientX, y: event.clientY }
      if (over?.isConnected) setWashOrigin(over, point)
      if (button) setWashOrigin(button, point)
      over = button
    }

    document.addEventListener('pointerover', track)
    return () => document.removeEventListener('pointerover', track)
  }, [])
}
