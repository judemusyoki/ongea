/** True when a key press landed where the space bar has its own job: a field being typed in, or anywhere inside an open dialog. */
export const isTyping = (target: EventTarget | null): boolean => {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
      target.closest('dialog') !== null)
  )
}
