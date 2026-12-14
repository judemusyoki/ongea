const day = new Intl.DateTimeFormat(undefined, { dateStyle: 'long' })

/** A moment as the date on this device, written out: "14 December 2026". */
export const formatDay = (time: number): string => {
  return day.format(time)
}
