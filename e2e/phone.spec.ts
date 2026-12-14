import { expect, test } from '@playwright/test'

/**
 * On a phone the channel screen is one tall column: the talk button first, the
 * log below it, and the page scrolls. A new log entry must not scroll the page,
 * or the button slides out from under the thumb that is holding it.
 */

test.use({ viewport: { width: 390, height: 700 } })

test('the page stays put on a phone while the talk button is held', async ({ page }) => {
  await page.goto(`/#e2e-phone-${Date.now()}`)
  await page.getByTestId('join-name').fill('Alice')
  await page.getByTestId('join-submit').click()
  await expect(page.getByTestId('connection-status')).toHaveAttribute('data-state', 'online')

  const button = page.getByTestId('talk-button')
  const scrollY = () => page.evaluate(() => window.scrollY)
  // The button swells and shrinks with the voice, so its centre is what must not move.
  const centreY = async () => {
    const box = await button.boundingBox()
    if (!box) throw new Error('The talk button is not on the page')
    return box.y + box.height / 2
  }
  const box = await button.boundingBox()
  if (!box) throw new Error('The talk button is not on the page')
  const before = await centreY()

  await page.mouse.move(box.x + box.width / 2, before)
  await page.mouse.down()
  await expect(button).toHaveAttribute('data-mode', 'live')
  await expect(page.getByTestId('log-live-entry')).toBeAttached()
  // Long enough to carry audio, so the transmission is logged on release.
  await page.waitForTimeout(600)

  expect(await scrollY(), 'the page did not scroll when the live entry appeared').toBe(0)
  expect(await centreY(), 'the button is still under the pointer').toBeCloseTo(before, 0)

  await page.mouse.up()
  await expect(page.getByTestId('log-entry')).toHaveCount(1)
  expect(await scrollY(), 'the page did not scroll when the entry was logged').toBe(0)
})
