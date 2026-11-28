import { defineConfig, devices } from '@playwright/test';
import dotenv from 'dotenv';
dotenv.config({ path: 'services/core-api/.env', quiet: true });
export default defineConfig({
  testDir: './tests/e2e', timeout: 90000, expect: { timeout: 20000 }, fullyParallel: false, workers: 1, retries: 0,
  reporter: [['list'], ['json', { outputFile: 'artifacts/browser-results.json' }]],
  use: { baseURL: process.env.TEST_WEB_URL || 'http://localhost:3300', screenshot:'only-on-failure', trace:'off', video:'off' },
  projects: [ { name:'desktop', use: { ...devices['Desktop Chrome'] } }, { name:'mobile', use: { ...devices['iPhone 13'], defaultBrowserType:'chromium' } } ]
});
