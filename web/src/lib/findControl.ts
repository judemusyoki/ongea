/**
 * The button or link a key press landed on, or null anywhere else. On one of these the space bar
 * has a job of its own: it presses that control.
 */
export const findControl = (target: EventTarget | null): Element | null => {
  return target instanceof Element ? target.closest('button, a[href], summary') : null
}
