/** The parts of a pointer event that show whether something really touched the screen. */
export type PointerShape = {
  width: number
  height: number
  pressure: number
  detail: number
  pointerType: string
}
