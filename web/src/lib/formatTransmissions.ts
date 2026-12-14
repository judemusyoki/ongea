/** A count of transmissions in words: "1 transmission", "3 transmissions". */
export const formatTransmissions = (count: number): string => {
  return `${count} transmission${count === 1 ? '' : 's'}`
}
