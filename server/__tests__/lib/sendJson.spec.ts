import type { ServerResponse } from 'node:http'
import { describe, expect, test, vi } from 'vitest'

import { sendJson } from '@/lib/sendJson'

describe('sendJson', () => {
  test('writes the status, JSON headers and the serialised body', () => {
    const res = { writeHead: vi.fn(), end: vi.fn() }

    sendJson(res as unknown as ServerResponse, 404, { error: 'not_found' })

    expect(res.writeHead).toHaveBeenCalledWith(404, {
      'content-type': 'application/json',
      'access-control-allow-origin': '*',
    })
    expect(res.end).toHaveBeenCalledWith('{"error":"not_found"}')
  })
})
