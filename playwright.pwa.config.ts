import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/pwa',
  timeout: 40000,
  use: { baseURL: 'http://localhost:5198', channel: 'msedge', viewport: { width: 1400, height: 850 } },
  webServer: { command: 'npx vite build && npx vite preview --port 5198 --strictPort', url: 'http://localhost:5198', reuseExistingServer: false, timeout: 90000 },
});
