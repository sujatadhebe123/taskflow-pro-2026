import { defineConfig, devices } from '@playwright/test';

const apiPort = 5001;
const clientPort = 5173;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${clientPort}`,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium-desktop',
      testIgnore: /responsive\.spec\.js/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 } },
    },
    {
      name: 'chromium-mobile',
      testMatch: /responsive\.spec\.js/,
      use: { ...devices['iPhone 13'], browserName: 'chromium' },
    },
  ],
  webServer: [
    {
      command: 'node ../server/tests/e2eServer.js',
      url: `http://127.0.0.1:${apiPort}/api/health`,
      reuseExistingServer: false,
      timeout: 600_000,
      env: {
        E2E_API_PORT: String(apiPort),
        CLIENT_URL: `http://127.0.0.1:${clientPort}`,
      },
    },
    {
      command: `npm run dev -- --host 127.0.0.1 --port ${clientPort} --strictPort`,
      url: `http://127.0.0.1:${clientPort}`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        VITE_API_URL: `http://127.0.0.1:${apiPort}/api`,
        VITE_SOCKET_URL: `http://127.0.0.1:${apiPort}`,
      },
    },
  ],
});
