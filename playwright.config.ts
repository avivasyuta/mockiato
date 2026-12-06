import path from 'path';
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
    headless: true,
  },
  projects: [
    {
      name: 'chromium',
      // The interceptor suite runs the real extension and manages its own browser context.
      testIgnore: 'interceptor/**',
      use: {
        ...devices['Desktop Chrome'],
        // Load the extension
        launchOptions: {
          args: [
            `--disable-extensions-except=${path.join(process.cwd(), 'dist')}`,
            `--load-extension=${path.join(process.cwd(), 'dist')}`,
          ],
        },
      },
    },
    {
      // Real unpacked extension from dist/ against a local deterministic backend.
      // See e2e/interceptor/fixtures.ts.
      name: 'interceptor',
      testMatch: 'interceptor/**/*.spec.ts',
    },
  ],
  webServer: [
    {
      command: 'npm run build && python3 -m http.server 3000 --directory .',
      url: 'http://localhost:3000',
      reuseExistingServer: !process.env.CI,
    },
    {
      command: 'node e2e/interceptor/server.mjs',
      url: 'http://localhost:3100/health',
      reuseExistingServer: !process.env.CI,
    },
  ],
});
