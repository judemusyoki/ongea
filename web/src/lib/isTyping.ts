/** True when a key press landed somewhere text is being entered, so the space bar should type a space. */
export const isTyping = (target: EventTarget | null): boolean => {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  )
}
