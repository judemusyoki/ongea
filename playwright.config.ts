import { defineConfig, devices } from '@playwright/test'

/**
 * E2E test configuration.
 *
 * Runs against the real server and the real web client. Anything already listening
 * (`npm run dev`) is reused; otherwise Playwright starts it and stops it afterwards.
 *
 * Optional env vars:
 *   E2E_SERVER_URL – where the server is, if not http://localhost:8080
 *   E2E_WEB_URL    – where the web client is, if not http://localhost:5173
 */

const SERVER_URL = process.env.E2E_SERVER_URL || 'http://localhost:8080'
const WEB_URL = process.env.E2E_WEB_URL || 'http://localhost:5173'

/** Specs that call the server directly and need no browser. */
const SERVER_SPECS = /server\.spec\.ts$/

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false, // specs share one in-memory server
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [['html', { open: 'never' }], ['list']],

  use: {
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },

  projects: [
    {
      name: 'server',
      testMatch: SERVER_SPECS,
      use: { baseURL: SERVER_URL },
    },
    {
      name: 'chromium',
      testIgnore: SERVER_SPECS,
      use: {
        ...devices['Desktop Chrome'],
        baseURL: WEB_URL,
        permissions: ['microphone'],
        launchOptions: {
          // Grant the mic without a prompt and feed it Chrome's built-in test tone.
          args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
        },
      },
    },
  ],

  webServer: [
    {
      command: 'npm start',
      url: `${SERVER_URL}/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
    {
      command: 'npm run dev -w @ongea/web',
      url: WEB_URL,
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
      // The dev server proxies /ws and /api to the server under test.
      env: { ONGEA_SERVER: SERVER_URL },
    },
  ],
})
