/** What the talk button shows. The value is also the button's `data-mode`, which the stylesheet keys on. */
export enum TalkMode {
  OFFLINE = 'offline',
  NO_MIC = 'nomic',
  REQUESTING = 'requesting',
  LIVE = 'live',
  RECEIVING = 'receiving',
  IDLE = 'idle',
}
