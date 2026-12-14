import { type Browser, expect, type Page, test } from '@playwright/test'

/**
 * Real browser windows with a simulated microphone talk to each other through
 * the real server: the whole path from the talk button to the other person's log.
 */

// A fresh channel each run, so earlier runs' log entries do not affect the counts.
const CHANNEL = `e2e-${Date.now()}`

/** Anything a page threw while the test ran, as "name: message". */
const pageErrors: string[] = []

const join = async (browser: Browser, name: string): Promise<Page> => {
  const context = await browser.newContext()
  const page = await context.newPage()
  page.on('pageerror', (error) => pageErrors.push(`${name}: ${error.message}`))
  await page.goto(`/#${CHANNEL}`)
  await page.getByTestId('join-name').fill(name)
  await page.getByTestId('join-submit').click()
  await expect(page.getByTestId('connection-status')).toHaveAttribute('data-state', 'online')
  return page
}

const talkButton = (page: Page) => page.getByTestId('talk-button')

/** Presses the mouse button down on the talk button and keeps it down. */
const holdTalkButton = async (page: Page): Promise<void> => {
  const box = await talkButton(page).boundingBox()
  if (!box) throw new Error('The talk button is not on the page')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
}

/** The loudest the talk button's level meter gets over the next `ms` milliseconds. */
const peakLevel = (page: Page, ms: number): Promise<number> =>
  talkButton(page).evaluate(
    (button, duration) =>
      new Promise<number>((resolve) => {
        const until = performance.now() + duration
        let peak = 0
        const sample = () => {
          peak = Math.max(peak, Number((button as HTMLElement).style.getPropertyValue('--level')))
          if (performance.now() < until) requestAnimationFrame(sample)
          else resolve(peak)
        }
        sample()
      }),
    ms,
  )

test('two people talk, a third catches up, one leaves', async ({ browser }) => {
  const alice = await join(browser, 'Alice')
  const bob = await join(browser, 'Bob')

  await test.step('both are on the channel with a working mic', async () => {
    await expect(alice.getByTestId('channel-name')).toHaveText(CHANNEL)
    // The people list shows everyone else; the count beside it includes me.
    await expect(alice.getByTestId('person')).toHaveCount(1)
    await expect(alice.getByTestId('person')).toContainText('Bob')
    await expect(bob.getByTestId('person')).toHaveCount(1)
    await expect(bob.getByTestId('people-count')).toContainText('2')
    await expect(talkButton(alice)).toHaveAttribute('data-mode', 'idle')
    await expect(talkButton(bob)).toHaveAttribute('data-mode', 'idle')
  })

  await test.step('Alice holds the button and Bob hears her', async () => {
    await holdTalkButton(alice)
    await expect(talkButton(alice), 'speaker goes on air').toHaveAttribute('data-mode', 'live')
    await expect(talkButton(bob), 'listener is receiving').toHaveAttribute('data-mode', 'receiving')
    await expect(bob.getByTestId('status-headline')).toHaveText('Alice is talking')
    await expect(bob.getByTestId('person')).toHaveAttribute('data-talking', 'true')
    await expect(alice.getByTestId('status-headline')).toHaveText('You are on air')
    await expect(bob.getByTestId('log-live-entry')).toContainText('Alice')
    expect(await peakLevel(bob, 1_500), 'listener receives and plays audio').toBeGreaterThan(0.02)
  })

  await test.step('Bob cannot talk over her', async () => {
    await holdTalkButton(bob)
    await expect(bob.getByTestId('status-detail')).toContainText('Alice has the channel')
    await expect(bob.getByTestId('status-detail')).toHaveAttribute('data-alert', 'true')
    await expect(talkButton(bob)).toHaveAttribute('data-refused', 'true')
    await expect(talkButton(bob)).toHaveAttribute('data-mode', 'receiving')
    await bob.mouse.up()
    await expect(talkButton(alice), 'Alice keeps the floor').toHaveAttribute('data-mode', 'live')
  })

  await test.step('letting go frees the floor and logs the transmission', async () => {
    await alice.mouse.up()
    await expect(talkButton(alice)).toHaveAttribute('data-mode', 'idle')
    await expect(talkButton(bob)).toHaveAttribute('data-mode', 'idle')
    await expect(bob.getByTestId('status-headline')).toHaveText('Channel clear')
    await expect(
      bob.getByTestId('status-detail'),
      'the refusal is gone the moment the channel frees up',
    ).not.toHaveAttribute('data-alert')
    await expect(alice.getByTestId('log-entry')).toHaveCount(1)
    await expect(bob.getByTestId('log-entry')).toHaveCount(1)
    await expect(bob.getByTestId('log-entry')).toContainText('Alice')
  })

  await test.step('the space bar talks too', async () => {
    await bob.keyboard.down('Space')
    await expect(talkButton(bob)).toHaveAttribute('data-mode', 'live')
    await expect(talkButton(alice)).toHaveAttribute('data-mode', 'receiving')
    // Long enough to carry audio: a tap with none is not logged.
    await bob.waitForTimeout(600)
    await bob.keyboard.up('Space')
    await expect(talkButton(bob)).toHaveAttribute('data-mode', 'idle')
    await expect(alice.getByTestId('log-entry')).toHaveCount(2)
    await expect(bob.getByTestId('log-entry')).toHaveCount(2)
  })

  const carol = await join(browser, 'Carol')

  await test.step('a late joiner gets the log, marked as missed from where it starts', async () => {
    await expect(carol.getByTestId('log-entry')).toHaveCount(2)
    await expect(carol.getByTestId('away-marker')).toContainText('Before you joined')
    await expect(carol.getByTestId('away-count')).toContainText('2 transmissions')
    await expect(carol.locator('[data-testid="log-entry"][data-missed]')).toHaveCount(2)
    await expect(bob.getByTestId('away-marker'), 'Bob heard it all live').toHaveCount(0)
    await expect(bob.getByTestId('person')).toHaveCount(2)
  })

  await test.step('dismissing the marker clears the missed tags', async () => {
    await carol.getByTestId('dismiss-missed').click()
    await expect(carol.getByTestId('away-marker')).toHaveCount(0)
    await expect(carol.locator('[data-testid="log-entry"][data-missed]')).toHaveCount(0)
    await expect(carol.getByTestId('log-entry')).toHaveCount(2)
  })

  await test.step('leaving updates presence and returns to the join screen', async () => {
    await alice.getByTestId('leave-button').click()
    await expect(alice.getByTestId('join-screen')).toBeVisible()
    await expect(bob.getByTestId('person')).toHaveCount(1)
    await expect(bob.getByTestId('person')).toContainText('Carol')
    await expect(carol.getByTestId('person')).toHaveCount(1)
  })

  expect(pageErrors, 'no page threw an error').toEqual([])
})

test('an invite link fills in the channel, and the name is remembered', async ({ page }) => {
  await page.goto('/#night-shift')
  await expect(page.getByTestId('join-channel')).toHaveValue('night-shift')

  await page.getByTestId('join-name').fill('Dana')
  await page.getByTestId('join-submit').click()
  await expect(page.getByTestId('channel-name')).toHaveText('night-shift')
  await expect(page.getByTestId('connection-status')).toHaveAttribute('data-state', 'online')

  await page.getByTestId('leave-button').click()
  await expect(page.getByTestId('join-name')).toHaveValue('Dana')
})

test('the theme switch changes the look and is remembered', async ({ context, page }) => {
  const theme = (target: Page) => target.locator('html')
  const background = (target: Page) =>
    target.evaluate(() => getComputedStyle(document.body).backgroundColor)

  await page.goto(`/#e2e-theme-${Date.now()}`)
  await expect(theme(page), 'a first visit is dark').toHaveAttribute('data-theme', 'dark')
  await expect(page.getByTestId('theme-dark')).toHaveAttribute('aria-pressed', 'true')

  const backgrounds = new Set<string>()
  await test.step('each theme can be picked on the join screen', async () => {
    backgrounds.add(await background(page))
    for (const id of ['light', 'retro', 'basic']) {
      await page.getByTestId(`theme-${id}`).click()
      await expect(theme(page)).toHaveAttribute('data-theme', id)
      await expect(page.getByTestId(`theme-${id}`)).toHaveAttribute('aria-pressed', 'true')
      backgrounds.add(await background(page))
    }
    expect(backgrounds.size, 'every theme has its own background').toBe(4)
  })

  await test.step('the choice carries into the channel, where it can be changed too', async () => {
    await page.getByTestId('join-name').fill('Dana')
    await page.getByTestId('join-submit').click()
    await expect(page.getByTestId('connection-status')).toHaveAttribute('data-state', 'online')
    await expect(theme(page)).toHaveAttribute('data-theme', 'basic')
    await expect(page.getByTestId('talk-button')).toBeVisible()

    for (const id of ['dark', 'light', 'retro']) {
      await page.getByTestId(`theme-${id}`).click()
      await expect(theme(page)).toHaveAttribute('data-theme', id)
      await expect(page.getByTestId('talk-button'), `the button is there in ${id}`).toBeVisible()
      await expect(page.getByTestId('log')).toBeVisible()
    }
  })

  await test.step('a new tab opens in the theme chosen last', async () => {
    const tab = await context.newPage()
    await tab.goto('/')
    await expect(theme(tab)).toHaveAttribute('data-theme', 'retro')
    await expect(tab.getByTestId('theme-retro')).toHaveAttribute('aria-pressed', 'true')
  })
})
