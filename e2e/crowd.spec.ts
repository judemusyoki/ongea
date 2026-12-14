import { expect, type Page, test } from '@playwright/test'

import { joinMockListener, type MockListener } from './helpers/joinMockListener'

/**
 * A channel with many people on it. The people row must stay one compact block that ends in "+N",
 * so the talk button does not move under a thumb as people come and go, and whoever is talking
 * must never be hidden behind "+N". Everyone but the page itself is a mock listener: a bare socket.
 */

const SERVER_URL = process.env.E2E_SERVER_URL || 'http://localhost:8080'

let listeners: MockListener[] = []

/** Brings the channel up to `total` mock listeners, named P1, P2… in the order they joined. */
const fillTo = async (channel: string, total: number): Promise<void> => {
  while (listeners.length < total) {
    listeners.push(await joinMockListener(SERVER_URL, channel, `P${listeners.length + 1}`))
  }
}

const join = async (page: Page, channel: string): Promise<void> => {
  await page.goto(`/#${channel}`)
  await page.getByTestId('join-name').fill('Me')
  await page.getByTestId('join-submit').click()
  await expect(page.getByTestId('connection-status')).toHaveAttribute('data-state', 'online')
}

const talkButtonCentre = async (page: Page): Promise<number> => {
  const box = await page.getByTestId('talk-button').boundingBox()
  if (!box) throw new Error('The talk button is not on the page')
  return Math.round(box.y + box.height / 2)
}

/** The number on the "+N" at the end of the row. */
const hiddenCount = async (page: Page): Promise<number> =>
  Number((await page.getByTestId('more-people').locator('.node').innerText()).replace('+', ''))

test.afterEach(() => {
  for (const listener of listeners) listener.leave()
  listeners = []
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 780 } })

  test('the talk button stays where it is however many people join', async ({ page }) => {
    const channel = `e2e-crowd-phone-${Date.now()}`
    await join(page, channel)
    const people = page.getByTestId('people')
    const positions: Record<string, number> = {}

    for (const total of [1, 3, 4, 10, 25]) {
      await fillTo(channel, total)
      await expect(page.getByTestId('people-count')).toContainText(`On channel · ${total + 1}`)
      if (total > 3) await expect(people).toHaveAttribute('data-crowd', 'true')
      else await expect(people).not.toHaveAttribute('data-crowd')
      positions[`${total} others`] = await talkButtonCentre(page)
    }

    const [first, ...rest] = Object.values(positions)
    for (const position of rest) {
      expect(position, `the button's centre, by crowd size: ${JSON.stringify(positions)}`).toBe(
        first,
      )
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      'the row does not push the page sideways',
    ).toBe(390)
  })

  test('a crowd is one row that ends in "+N", and the talker is never behind it', async ({
    page,
  }) => {
    const channel = `e2e-crowd-talker-${Date.now()}`
    await fillTo(channel, 25)
    await join(page, channel)

    const row = page.getByTestId('person')
    await expect(page.getByTestId('more-people')).toBeVisible()
    const shown = await row.count()
    expect(shown, 'some of the 25 have a place').toBeGreaterThan(1)
    expect(shown + (await hiddenCount(page)), 'the row and "+N" add up to everyone').toBe(25)
    const tops = await row.evaluateAll((items) =>
      items.map((item) => Math.round(item.getBoundingClientRect().top)),
    )
    expect(new Set(tops).size, 'they sit on one row').toBe(1)
    await expect(row.filter({ hasText: 'P25' }), 'the newest arrival is behind "+N"').toHaveCount(0)

    // The last to join talks: they take the last place in the row, and nobody else moves.
    const before = await row.allInnerTexts()
    expect(await listeners[24]!.startTalking()).toBe(true)
    const talker = page.locator('[data-testid="person"][data-talking]')
    await expect(talker).toContainText('P25')
    await expect(page.getByTestId('status-headline')).toHaveText('P25 is talking')
    await expect(row).toHaveCount(shown)
    expect((await row.allInnerTexts()).slice(0, -1)).toEqual(before.slice(0, -1))

    listeners[24]!.stopTalking()
    await expect(talker).toHaveCount(0)
    await expect(row.filter({ hasText: 'P25' })).toHaveCount(0)
  })

  test('the full list opens from "+N", and the space bar there does not key the radio', async ({
    page,
  }) => {
    const channel = `e2e-crowd-roster-${Date.now()}`
    await fillTo(channel, 12)
    await join(page, channel)
    const roster = page.getByTestId('roster')
    const talkButton = page.getByTestId('talk-button')

    await page.getByTestId('more-people').click()
    await expect(roster).toBeVisible()
    await expect(page.getByTestId('roster-person')).toHaveCount(13)
    await expect(page.getByTestId('roster-person').first()).toContainText('Me (you)')
    await expect(page.getByTestId('roster-person').last()).toContainText('P12')

    await test.step('someone talking shows in the list', async () => {
      expect(await listeners[11]!.startTalking()).toBe(true)
      await expect(page.locator('[data-testid="roster-person"][data-talking]')).toContainText('P12')
      listeners[11]!.stopTalking()
      await expect(talkButton).toHaveAttribute('data-mode', 'idle')
    })

    await test.step('space presses Close instead of talking', async () => {
      await page.getByTestId('roster-close').focus()
      await page.keyboard.down('Space')
      await page.waitForTimeout(300)
      await expect(talkButton, 'the radio was not keyed').toHaveAttribute('data-mode', 'idle')
      await page.keyboard.up('Space')
      await expect(roster).toBeHidden()
      await expect(
        page.locator('[data-testid="log-entry"][data-mine]'),
        'nothing of mine was transmitted',
      ).toHaveCount(0)
    })

    await test.step('the head count opens it too, and Escape closes it', async () => {
      await page.getByTestId('people-count').click()
      await expect(roster).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(roster).toBeHidden()
    })

    await test.step('it opens again afterwards, and a tap outside the sheet closes it', async () => {
      await page.getByTestId('more-people').click()
      await expect(roster).toBeVisible()
      await page.mouse.click(195, 40)
      await expect(roster).toBeHidden()
    })

    await test.step('with the list shut, the space bar talks again', async () => {
      await page.keyboard.down('Space')
      await expect(talkButton).toHaveAttribute('data-mode', 'live')
      await page.keyboard.up('Space')
      await expect(talkButton).toHaveAttribute('data-mode', 'idle')
    })
  })
})

test('on a wide screen a crowd takes two rows before "+N"', async ({ page }) => {
  const channel = `e2e-crowd-wide-${Date.now()}`
  await fillTo(channel, 40)
  await join(page, channel)

  const row = page.getByTestId('person')
  await expect(page.getByTestId('more-people')).toBeVisible()
  const tops = await row.evaluateAll((items) =>
    items.map((item) => Math.round(item.getBoundingClientRect().top)),
  )
  expect(new Set(tops).size).toBe(2)
  expect((await row.count()) + (await hiddenCount(page))).toBe(40)

  for (const id of ['light', 'retro', 'basic']) {
    await page.getByTestId(`theme-${id}`).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', id)
    await expect(page.getByTestId('more-people'), `"+N" is there in ${id}`).toBeVisible()
    expect(
      (await row.count()) + (await hiddenCount(page)),
      `the row and "+N" add up in ${id}`,
    ).toBe(40)
    await expect(
      page.getByTestId('talk-button'),
      `the button is on screen in ${id}`,
    ).toBeInViewport()
  }
})
