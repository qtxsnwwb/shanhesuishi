import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  use: {
    baseURL: 'http://127.0.0.1:4321',
    // 桌面默认打开立体版；平面版的测试统一记住「平面」这个选择，立体版测试在自己的文件里另行设置。
    storageState: 'tests/e2e/flat-view.storage.json',
  },
  webServer: {
    command: 'npm.cmd run dev -- --host 127.0.0.1 --port 4321',
    url: 'http://127.0.0.1:4321',
    reuseExistingServer: true,
    env: {
      ASTRO_TELEMETRY_DISABLED: '1',
    },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['iPhone 13'], browserName: 'chromium' } },
  ],
});
