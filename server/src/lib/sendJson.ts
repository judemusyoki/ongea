// Node
import type { ServerResponse } from 'node:http'

/** Ends an HTTP response with a JSON body, readable from any origin. */
export const sendJson = (res: ServerResponse, status: number, body: unknown): void => {
  res.writeHead(status, {
    'content-type': 'application/json',
    'access-control-allow-origin': '*',
  })
  res.end(JSON.stringify(body))
}
