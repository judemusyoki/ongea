/** What a saved record is called, without its extension: the channel and the day on this device, "ongea-ops-2026-12-14". */
export const getRecordName = (channel: string, time: number): string => {
  const day = new Date(time)
  const month = String(day.getMonth() + 1).padStart(2, '0')
  const date = String(day.getDate()).padStart(2, '0')
  return `ongea-${channel}-${day.getFullYear()}-${month}-${date}`
}
