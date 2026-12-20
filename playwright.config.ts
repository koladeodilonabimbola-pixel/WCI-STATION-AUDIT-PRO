import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 60000,
  use: {
    baseURL: 'http://127.0.0.1:3002',
    trace: 'on-first-retry',
  },
  webServer: {
    command: '__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS=bmg6pts504-3002.agent37.app DISABLE_HMR=true bun run dev -- --port 3002 --bypass-lock',
    url: 'http://127.0.0.1:3002',
    reuseExistingServer: true,
    timeout: 120000,
  },
});