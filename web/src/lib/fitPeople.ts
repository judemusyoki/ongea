// Types
import type { Member } from '@ongea/shared/types'

/**
 * Who gets a place in the crowded row. Everyone, if there is room; otherwise one place is kept for
 * "+N", and whoever is talking borrows the last of the rest while they talk, so nobody else moves.
 */
export const fitPeople = (
  others: Member[],
  places: number,
  talkerId: string | undefined,
): Member[] => {
  if (others.length <= places) return others
  const shown = others.slice(0, places - 1)
  const talker = others.find((member) => member.id === talkerId)
  return talker && !shown.includes(talker) ? [...shown.slice(0, -1), talker] : shown
}
