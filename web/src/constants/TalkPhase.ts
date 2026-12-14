/** idle → requesting (asked for the floor) → live (granted, sending) → closing (released, mic still open briefly). */
export enum TalkPhase {
  IDLE = 'idle',
  REQUESTING = 'requesting',
  LIVE = 'live',
  CLOSING = 'closing',
}
