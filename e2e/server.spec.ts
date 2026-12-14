import { expect, test } from '@playwright/test'

test('the health endpoint reports the server is up', async ({ request }) => {
  const response = await request.get('/health')
  expect(response.status()).toBe(200)

  const body = await response.json()
  expect(body.status).toBe('ok')
  expect(body).toEqual(
    expect.objectContaining({
      connections: expect.any(Number),
      channels: expect.any(Number),
      droppedAudioFrames: expect.any(Number),
    }),
  )
})

test('the channel list is public JSON', async ({ request }) => {
  const response = await request.get('/api/channels')
  expect(response.status()).toBe(200)
  expect(response.headers()['access-control-allow-origin']).toBe('*')
  expect(Array.isArray(await response.json())).toBe(true)
})

test('an unknown path answers 404 with a JSON error', async ({ request }) => {
  const response = await request.get('/nope')
  expect(response.status()).toBe(404)
  expect(await response.json()).toEqual({ error: 'not_found' })
})
