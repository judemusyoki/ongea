/** A mouse or trackpad nearly always comes with a keyboard; a touch screen usually does not. */
export const hasKeyboard = (): boolean => {
  return typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches
}
