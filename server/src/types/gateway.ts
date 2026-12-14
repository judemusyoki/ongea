export type GatewayOptions = {
  heartbeatMs: number
  /** Audio frames are dropped for a listener whose socket has more than this queued. */
  maxBufferedBytes: number
}
