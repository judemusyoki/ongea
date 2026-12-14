/** The two lines above the talk button: what the channel is doing, then what I can do about it. */
export type ChannelStatus = {
  headline: string
  detail: string
  /** True when the detail is a notice that needs attention. */
  alert: boolean
}
