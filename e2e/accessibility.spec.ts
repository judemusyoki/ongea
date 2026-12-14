import AxeBuilder from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'

import { joinMockListener, type MockListener } from './helpers/joinMockListener'

/**
 * What a screen reader or keyboard user needs from the page: nothing axe can find wrong with
 * either screen in any theme (labels, roles, colour contrast), and a talk button that works
 * without holding a pointer on it.
 */

/** The ids `index.html` and the theme switch know, as saved in the browser. */
const THEMES = ['dark', 'light', 'retro', 'basic']

const SERVER_URL = process.env.E2E_SERVER_URL || 'http://localhost:8080'

/** People who are only there to fill the channel: bare sockets, not browsers. */
let crowd: MockListener[] = []

test.afterEach(() => {
  for (const listener of crowd) listener.leave()
  crowd = []
})

const join = async (page: Page, name: string, channel: string): Promise<void> => {
  await page.goto(`/#${channel}`)
  await page.getByTestId('join-name').fill(name)
  await page.getByTestId('join-submit').click()
  await expect(page.getByTestId('connection-status')).toHaveAttribute('data-state', 'online')
}

/**
 * The one finding left as it is. Axe wants all the text on the talk button in its name, which
 * would put the countdown there ("On air 12 s left") and have it change every second. The name is
 * the large label alone, which is what someone using voice control says, and the line under it is
 * the button's description.
 */
const ACCEPTED = 'label-content-name-mismatch at .talk'

/** Every problem axe finds on the page as it is now, as "rule at where: what is wrong". */
const problems = async (page: Page): Promise<string[]> => {
  const { violations } = await new AxeBuilder({ page }).analyze()
  return violations
    .flatMap((violation) =>
      violation.nodes.map((node) => ({
        where: `${violation.id} at ${node.target.join(' ')}`,
        what: violation.help,
      })),
    )
    .filter((problem) => problem.where !== ACCEPTED)
    .map((problem) => `${problem.where}: ${problem.what}`)
}

for (const theme of THEMES) {
  test(`axe finds nothing wrong in the ${theme} theme`, async ({ browser }) => {
    const channel = `e2e-axe-${theme}-${Date.now()}`
    const context = await browser.newContext()
    await context.addInitScript((id) => localStorage.setItem('ongea:theme', id), theme)
    const page = await context.newPage()

    await test.step('on the join screen', async () => {
      await page.goto(`/#${channel}`)
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      await expect(page.getByTestId('join-screen')).toBeVisible()
      expect(await problems(page)).toEqual([])
    })

    // Someone else on the channel, so the people list has a person in it.
    const other = await (await browser.newContext()).newPage()
    await join(other, 'Bob', channel)
    await join(page, 'Alice', channel)
    await expect(page.getByTestId('person')).toHaveCount(1)

    await test.step('on the channel screen, with the channel clear', async () => {
      await expect(page.getByTestId('talk-button')).toHaveAttribute('data-mode', 'idle')
      expect(await problems(page)).toEqual([])
    })

    await test.step('while on air', async () => {
      await page.keyboard.press('Enter')
      await expect(page.getByTestId('talk-button')).toHaveAttribute('data-mode', 'live')
      expect(await problems(page)).toEqual([])
    })

    await test.step('with a transmission in the conversation', async () => {
      // Long enough to carry audio, so the transmission is logged when it ends.
      await page.waitForTimeout(600)
      await page.keyboard.press('Enter')
      await expect(page.getByTestId('log-entry')).toHaveCount(1)
      await expect(page.getByTestId('talk-button')).toHaveAttribute('data-mode', 'idle')
      expect(await problems(page)).toEqual([])
    })

    await test.step('while someone else is talking', async () => {
      await other.getByTestId('talk-button').focus()
      await other.keyboard.press('Enter')
      await expect(page.getByTestId('talk-button')).toHaveAttribute('data-mode', 'receiving')
      expect(await problems(page)).toEqual([])
      await other.keyboard.press('Enter')
      await expect(page.getByTestId('talk-button')).toHaveAttribute('data-mode', 'idle')
    })

    await test.step('in a crowd, with the full list of people open', async () => {
      for (const name of ['P1', 'P2', 'P3', 'P4']) {
        crowd.push(await joinMockListener(SERVER_URL, channel, name))
      }
      await expect(page.getByTestId('people')).toHaveAttribute('data-crowd', 'true')
      expect(await problems(page)).toEqual([])

      await page.getByTestId('people-count').click()
      await expect(page.getByTestId('roster')).toBeVisible()
      await expect(page.getByTestId('roster-person')).toHaveCount(6)
      expect(await problems(page)).toEqual([])
    })
  })
}

test('the talk button works from the keyboard without being held', async ({ page }) => {
  await join(page, 'Alice', `e2e-keys-${Date.now()}`)
  const button = page.getByTestId('talk-button')

  await test.step('arriving on the channel puts the focus on the talk button', async () => {
    await expect(button).toBeFocused()
    await expect(button).toHaveAccessibleName('Hold to talk')
  })

  await test.step('Enter starts talking, and Enter again stops', async () => {
    await page.keyboard.press('Enter')
    await expect(button).toHaveAttribute('data-mode', 'live')
    await expect(button).toHaveAccessibleName('On air')
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    await page.waitForTimeout(600)

    await page.keyboard.press('Enter')
    await expect(page.getByTestId('log-entry')).toHaveCount(1)
    await expect(button).toHaveAttribute('data-mode', 'idle')
  })

  await test.step('space on the focused button is a hold: letting go stops, and stays stopped', async () => {
    await page.keyboard.down('Space')
    await expect(button).toHaveAttribute('data-mode', 'live')
    await page.waitForTimeout(600)
    await page.keyboard.up('Space')
    await expect(page.getByTestId('log-entry')).toHaveCount(2)
    // Were the release turned into a click, talking would start again here.
    await page.waitForTimeout(600)
    await expect(button).toHaveAttribute('data-mode', 'idle')
  })

  await test.step('a mouse hold is one transmission, with no click starting another', async () => {
    const box = await button.boundingBox()
    if (!box) throw new Error('The talk button is not on the page')
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await expect(button).toHaveAttribute('data-mode', 'live')
    await page.waitForTimeout(600)
    await page.mouse.up()
    await expect(page.getByTestId('log-entry')).toHaveCount(3)
    await page.waitForTimeout(600)
    await expect(button).toHaveAttribute('data-mode', 'idle')
  })
})

test('space talks after a mouse click on another button, but presses a button it was tabbed to', async ({
  page,
}) => {
  await join(page, 'Alice', `e2e-space-${Date.now()}`)
  const button = page.getByTestId('talk-button')

  await test.step('after clicking a theme with the mouse, space still talks', async () => {
    await page.getByTestId('theme-light').click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await page.keyboard.down('Space')
    await expect(button).toHaveAttribute('data-mode', 'live')
    await page.keyboard.up('Space')
    await expect(button).toHaveAttribute('data-mode', 'idle')
  })

  await test.step('tabbed to Leave, space leaves and does not talk', async () => {
    await button.focus()
    // Leave is the last button before the talk button when nobody else is on the channel.
    await page.keyboard.press('Shift+Tab')
    await expect(page.getByTestId('leave-button')).toBeFocused()
    await page.keyboard.press('Space')
    await expect(page.getByTestId('join-screen')).toBeVisible()
  })
})
