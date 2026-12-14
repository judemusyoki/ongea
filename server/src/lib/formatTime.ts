/** `HH:MM:SS` in UTC for an epoch-milliseconds timestamp. */
export const formatTime = (epochMs: number): string => {
  return new Date(epochMs).toISOString().slice(11, 19)
}
