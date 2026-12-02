import { defineConfig } from '@playwright/test';

const PORT = Number(process.env['E2E_PORT'] ?? 8099);

/**
 * Browser end-to-end tests. Fully offline: the web server is the project's own
 * static server; no external URLs are ever loaded. Set PW_CHANNEL=chrome to use
 * an installed Chrome instead of the Playwright-managed Chromium.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    channel: process.env['PW_CHANNEL'] || undefined,
    viewport: { width: 1280, height: 800 },
  },
  webServer: {
    command: `npm run build && node dist/src/server/main.js`,
    url: `http://127.0.0.1:${PORT}/healthz`,
    env: { PORT: String(PORT), HOST: '127.0.0.1' },
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
