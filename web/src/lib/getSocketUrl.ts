/** Where the WebSocket connects: `VITE_WS_URL` if set, otherwise `/ws` on the page's own host. */
export const getSocketUrl = (): string => {
  const override = import.meta.env.VITE_WS_URL as string | undefined
  return override ?? `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`
}
