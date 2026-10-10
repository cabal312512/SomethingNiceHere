import { defineConfig, devices } from '@playwright/test';
import { existsSync } from 'node:fs';
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:4321';
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 30000,
  expect: { timeout: 8000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: existsSync(edge) ? { executablePath: edge } : {},
  },
  projects: [
    {
      name: 'desktop',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 1000 },
      },
    },
  ],
  webServer: {
    command: 'pnpm dev',
    url: baseURL,
    // An existing development server may point to the owner's real database.
    reuseExistingServer: false,
    timeout: 60000,
    env: {
      APP_ENV: 'test',
      DATA_DIR: '.cache/e2e-data',
      // Test contexts use distinct documentation-only visitor addresses.
      TRUST_PROXY: 'true',
      ASTRO_TELEMETRY_DISABLED: '1',
    },
  },
});
