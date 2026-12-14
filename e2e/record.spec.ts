import { readFile } from 'node:fs/promises'

import { expect, test } from '@playwright/test'

/**
 * Saving the conversation as a document: the text file is a real download, and the PDF is the page
 * as the browser prints it, where the app gives way to the printout.
 */

test('the conversation can be saved as a text file and printed as a document', async ({ page }) => {
  // Stands in for the print dialog, and notes what the page was called when it opened.
  await page.addInitScript(() => {
    window.print = () => {
      document.body.dataset.printedAs = document.title
    }
  })
  const channel = `e2e-record-${Date.now()}`
  await page.goto(`/#${channel}`)
  await page.getByTestId('join-name').fill('Alice')
  await page.getByTestId('join-submit').click()
  await expect(page.getByTestId('connection-status')).toHaveAttribute('data-state', 'online')
  await expect(page.getByTestId('save-pdf')).toBeDisabled()

  const button = page.getByTestId('talk-button')
  const box = await button.boundingBox()
  if (!box) throw new Error('The talk button is not on the page')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await expect(button).toHaveAttribute('data-mode', 'live')
  // Long enough to carry audio, so the transmission is logged on release.
  await page.waitForTimeout(600)
  await page.mouse.up()
  await expect(page.getByTestId('log-entry')).toHaveCount(1)

  const downloading = page.waitForEvent('download')
  await page.getByTestId('save-text').click()
  const download = await downloading
  expect(download.suggestedFilename()).toMatch(
    new RegExp(`^ongea-${channel}-\\d{4}-\\d{2}-\\d{2}\\.txt$`),
  )
  const text = await readFile(await download.path(), 'utf8')
  expect(text).toContain(`Ongea Sasa · channel ${channel}`)
  expect(text).toContain('1 transmission · 1 speaker')
  expect(text).toMatch(/\[\d{2}.\d{2}.*\] Alice \(/)

  await page.getByTestId('save-pdf').click()
  await expect(page.locator('body')).toHaveAttribute(
    'data-printed-as',
    new RegExp(`^ongea-${channel}-\\d{4}-\\d{2}-\\d{2}$`),
  )
  await expect(page.getByTestId('printout')).toBeHidden()

  await page.emulateMedia({ media: 'print' })
  await expect(page.getByTestId('printout')).toBeVisible()
  await expect(page.getByTestId('printout-line')).toHaveCount(1)
  await expect(page.getByTestId('printout')).toContainText(`Channel ${channel}`)
  await expect(page.getByTestId('channel-screen')).toBeHidden()
})
