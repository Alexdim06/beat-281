import { defineConfig } from '@playwright/test';

// E2E against the built single-file dist/ (run `npx vite build` first). Served by `vite preview` and also opened via file://.
export default defineConfig({
  testDir: 'e2e',
  timeout: 180_000,
  workers: 3,
  reporter: [['list']],
  use: {
    browserName: 'chromium',
    viewport: { width: 1280, height: 720 },
    launchOptions: { args: ['--enable-precise-memory-info', '--autoplay-policy=no-user-gesture-required'] },
  },
  webServer: {
    command: 'npx vite preview --port 4199 --strictPort',
    url: 'http://localhost:4199/',
    reuseExistingServer: false,
  },
});
