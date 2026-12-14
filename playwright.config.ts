import { defineConfig } from '@playwright/test'

/**
 * E2E test configuration.
 *
 * Runs against the real server. If one is already listening (`npm run dev`) it is
 * reused; otherwise Playwright starts one and stops it afterwards.
 *
 * Optional env var:
 *   E2E_SERVER_URL – where the server is, if not http://localhost:8080
 */

const SERVER_URL = process.env.E2E_SERVER_URL || 'http://localhost:8080'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false, // specs share one in-memory server
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [['html', { open: 'never' }], ['list']],

  use: {
    baseURL: SERVER_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },

  // No browser projects yet: the specs so far talk to the server directly.
  // The web client adds a `chromium` project and a second `webServer` entry.

  webServer: {
    command: 'npm start',
    url: `${SERVER_URL}/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
})
