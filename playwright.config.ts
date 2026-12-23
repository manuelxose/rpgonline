import { defineConfig, devices } from '@playwright/test';

// E2E runs against the REAL stack: Colyseus game server (debug commands enabled) + Angular dev server.
export default defineConfig({
  testDir: './e2e',
  timeout: 15 * 60_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'test-results/report' }]],
  outputDir: 'test-results/artifacts',
  use: {
    baseURL: `http://localhost:${process.env['ASHES_PORT'] || 4200}`, // ASHES_PORT: see tools/dev.mjs
    locale: 'es-ES', // the UI follows the browser language; specs assert Spanish text unless they set their own
    viewport: { width: 1920, height: 1080 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: process.env['E2E_VIDEO'] ? { mode: 'on', size: { width: 1920, height: 1080 } } : 'off', // E2E_VIDEO=1 films the game
    actionTimeout: 30_000, // fail fast on a missing/blocked control instead of hanging until the test timeout
    launchOptions: { args: ['--ignore-gpu-blocklist', '--force_high_performance_gpu'] }, // with two graphics cards Chrome would take the slow one
  },
  // Uses the locally installed Chrome (PW_CHANNEL=msedge for Edge, PW_CHANNEL=chromium after `npx playwright install chromium`).
  projects: [{ name: 'chrome', use: { ...devices['Desktop Chrome'], channel: process.env['PW_CHANNEL'] ?? 'chrome', viewport: { width: 1920, height: 1080 }, locale: 'es-ES' } }],
  webServer: {
    command: 'node tools/dev.mjs',
    url: `http://localhost:${process.env['ASHES_PORT'] || 4200}`,
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
