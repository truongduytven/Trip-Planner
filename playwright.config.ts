import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.ts',
  timeout: 60000,
  use: {
    baseURL: process.env.TEST_URL || 'http://localhost:3147',
    viewport: { width: 1366, height: 930 },
  },
  workers: 1,
})
