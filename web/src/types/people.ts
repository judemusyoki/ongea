/** The crowded row as the stylesheet laid it out, in pixels. A value it did not give is NaN. */
export type RowMeasure = {
  /** The width of the row. */
  width: number
  /** The width of one person's place (`--slot`). */
  slot: number
  /** The space between two places. */
  gap: number
  /** How many rows there are (`--rows`). */
  rows: number
}
