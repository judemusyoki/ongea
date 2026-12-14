/**
 * Where the server's socket lives. With no setting, `/ws` on the page's own host (the dev
 * proxy, or a server that also serves the app). `VITE_WS_URL` may be given loosely, as the
 * server's plain web address: `https://host` is read as `wss://host/ws`.
 */
export const getSocketUrl = (): string => {
  const configured = (import.meta.env.VITE_WS_URL as string | undefined)?.trim()
  if (!configured) return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`

  let url: URL
  try {
    url = new URL(configured)
  } catch {
    throw new Error(`VITE_WS_URL is not a server address: "${configured}"`)
  }
  if (url.protocol === 'https:') url.protocol = 'wss:'
  if (url.protocol === 'http:') url.protocol = 'ws:'
  if (url.protocol !== 'wss:' && url.protocol !== 'ws:') {
    throw new Error(`VITE_WS_URL is not a server address: "${configured}"`)
  }
  if (url.pathname === '/') url.pathname = '/ws'
  return url.toString()
}
