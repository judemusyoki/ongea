const clock = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' })

/** A moment as the time of day on this device, to the minute: "09:12". */
export const formatClock = (time: number): string => {
  return clock.format(time)
}
