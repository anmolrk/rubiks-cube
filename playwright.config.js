// Browser tests: npm run test:e2e (builds, then serves dist/ with vite preview).
// Every test gets a fresh browser profile, so saved solve times on localhost are never touched.
import { defineConfig, devices } from '@playwright/test';

const PORT = 4387;

export default defineConfig({
  testDir: 'e2e',
  timeout: 60000,
  fullyParallel: true,
  workers: 3,
  reporter: [['list']],
  use: { baseURL: `http://localhost:${PORT}/`, viewport: { width: 1280, height: 900 } },
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: false,
    timeout: 60000,
  },
  projects: [
    { name: 'chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 1280, height: 900 } } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'], viewport: { width: 1280, height: 900 } } },
    { name: 'webkit', use: { ...devices['Desktop Safari'], viewport: { width: 1280, height: 900 } } },
  ],
});
