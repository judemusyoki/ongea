/** What someone else on the channel is doing, in a word or two. */
export const getPersonNote = (talking: boolean, onAir: boolean): string => {
  if (talking) return 'talking'
  return onAir ? 'hears you' : 'listening'
}
