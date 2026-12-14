// React
import { useEffect, useState } from 'react'

// Types
import type { Floor } from '@/types/state'

// Constants
import { COUNTDOWN_TICK_MS } from '@/constants/talk'

/** Seconds left before the server takes the floor back, ticking while someone is talking. Null when nobody is. */
export const useSecondsLeft = (floor: Floor | null, maxTalkMs: number): number | null => {
  const [, tick] = useState(0)
  const active = Boolean(floor)

  useEffect(() => {
    if (!active) return
    const timer = window.setInterval(() => tick((n) => n + 1), COUNTDOWN_TICK_MS)
    return () => window.clearInterval(timer)
  }, [active])

  if (!floor) return null
  return Math.max(0, Math.ceil((maxTalkMs - (Date.now() - floor.receivedAt)) / 1000))
}
