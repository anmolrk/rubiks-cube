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
  webServer: [
    {
      command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
      url: `http://localhost:${PORT}/`,
      reuseExistingServer: false,
      timeout: 60000,
    },
    // another site that frames the cube, for the iframe test
    { command: 'node e2e/host.js', url: 'http://127.0.0.1:4388/', reuseExistingServer: false },
  ],
  projects: [
    { name: 'chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 1280, height: 900 } } },
    { name: 'webkit', use: { ...devices['Desktop Safari'], viewport: { width: 1280, height: 900 } } },
    // Playwright's Firefox build does not start on macOS 27 ("Could not find profile folder"),
    // so it runs only when asked: E2E_FIREFOX=1 npm run test:e2e
    ...(process.env.E2E_FIREFOX ? [{ name: 'firefox', use: { ...devices['Desktop Firefox'], viewport: { width: 1280, height: 900 } } }] : []),
  ],
});
