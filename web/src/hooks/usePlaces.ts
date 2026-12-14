// React
import { type RefObject, useLayoutEffect, useRef, useState } from 'react'

// Lib
import { countPlaces } from '@/lib/countPlaces'

// Constants
import type { Theme } from '@/constants/Theme'

type Places = {
  /** Goes on the list that holds the row. */
  list: RefObject<HTMLUListElement | null>
  /** How many people the row has room for. Infinity while it is not crowded. */
  places: number
}

/**
 * How many small nodes the crowded row has room for. The stylesheet sets the width of one place
 * (`--slot`) and the number of rows (`--rows`) for each theme and screen size; this reads them and
 * the row's width, and again whenever the row is resized or the theme changes.
 */
export const usePlaces = (crowded: boolean, theme: Theme): Places => {
  const list = useRef<HTMLUListElement>(null)
  const [places, setPlaces] = useState(Infinity)

  // Measured before the browser paints, so the row is never seen overflowing first.
  useLayoutEffect(() => {
    const element = list.current
    if (!element || !crowded) return
    const measure = () => {
      const style = getComputedStyle(element)
      setPlaces(
        countPlaces({
          width: element.clientWidth,
          slot: parseFloat(style.getPropertyValue('--slot')),
          gap: parseFloat(style.columnGap),
          rows: parseFloat(style.getPropertyValue('--rows')),
        }),
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [crowded, theme])

  return { list, places: crowded ? places : Infinity }
}
