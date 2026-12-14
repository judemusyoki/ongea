// Types
import type { RowMeasure } from '@/types/people'

// Constants
import { MIN_PLACES } from '@/constants/people'

/** How many people the crowded row has room for. Infinity when the stylesheet has not said how wide a place is. */
export const countPlaces = ({ width, slot, gap, rows }: RowMeasure): number => {
  if (!(slot > 0)) return Infinity
  const between = gap || 0
  const perRow = Math.floor((width + between) / (slot + between))
  return Math.max(MIN_PLACES, perRow * (rows || 1))
}
