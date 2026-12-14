import { createServer, type IncomingMessage } from 'node:http'
import type { AddressInfo } from 'node:net'

export type SeenRequest = {
  method: string | undefined
  url: URL
  headers: IncomingMessage['headers']
  body: Buffer
}

export type FakeProvider = {
  /** Every request received, oldest first. */
  seen: SeenRequest[]
  baseUrl: string
  close(): Promise<void>
}

/**
 * A stand-in for a speech-to-text provider on a local port: records each request
 * and answers every one with `reply`. Pass `null` for a provider that never answers.
 */
export const fakeProvider = async (
  reply: { status: number; body: unknown } | null,
): Promise<FakeProvider> => {
  const seen: SeenRequest[] = []
  const server = createServer((req, res) => {
    const chunks: Buffer[] = []
    req.on('data', (chunk: Buffer) => chunks.push(chunk))
    req.on('end', () => {
      seen.push({
        method: req.method,
        url: new URL(req.url ?? '/', 'http://x'),
        headers: req.headers,
        body: Buffer.concat(chunks),
      })
      if (!reply) return
      res.writeHead(reply.status, { 'content-type': 'application/json' })
      res.end(JSON.stringify(reply.body))
    })
  })
  await new Promise<void>((resolve) => server.listen(0, resolve))
  const baseUrl = `http://localhost:${(server.address() as AddressInfo).port}`
  const close = async (): Promise<void> => {
    server.closeAllConnections()
    await new Promise((resolve) => server.close(resolve))
  }
  return { seen, baseUrl, close }
}
