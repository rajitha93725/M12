import { defineConfig, devices } from '@playwright/test';
import 'dotenv/config';

// One id per run, shared by every worker, so the test data of a run can be told apart and cleaned up.
process.env.M12_RUN_ID ||= Date.now().toString(36);

const BASE_URL = process.env.M12_BASE_URL ?? 'https://test.2012mahindians.org';

export default defineConfig({
  testDir: './tests',
  // The three test accounts are shared, and several flows change their tier or role,
  // so everything runs one test at a time.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 6 * 60_000,
  expect: { timeout: 20_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: BASE_URL,
    viewport: { width: 1366, height: 900 },
    actionTimeout: 30_000,
    navigationTimeout: 60_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    {
      name: 'e2e',
      testDir: './tests/specs',
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 900 } },
    },
  ],
});
