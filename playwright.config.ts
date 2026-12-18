import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  use: {
    baseURL: 'http://127.0.0.1:4321',
    // 桌面默认打开立体版；平面版的测试统一记住「平面」这个选择，立体版测试在自己的文件里另行设置。
    storageState: 'tests/e2e/flat-view.storage.json',
    // CI 上失败时留下截图和录像，随报告一起上传，方便看现场。
    screenshot: 'only-on-failure',
    trace: process.env.CI ? 'retain-on-failure' : 'off',
  },
  webServer: [
    {
      command: `${process.platform === 'win32' ? 'npm.cmd' : 'npm'} run dev -- --host 127.0.0.1 --port 4321`,
      timeout: 120_000,
      url: 'http://127.0.0.1:4321',
      reuseExistingServer: true,
      env: {
        ASTRO_TELEMETRY_DISABLED: '1',
      },
    },
    // 繁体版是构建后转出来的，开发服务器上没有：用构建产物（dist/，先跑 npm run build）另开一个服务器测。
    {
      command: `${process.platform === 'win32' ? 'npx.cmd' : 'npx'} astro preview --host 127.0.0.1 --port 4324`,
      timeout: 120_000,
      url: 'http://127.0.0.1:4324',
      reuseExistingServer: true,
      env: {
        ASTRO_TELEMETRY_DISABLED: '1',
      },
    },
  ],
  // CI 上首次编译较慢，偶发的时序问题允许重试一次。
  retries: process.env.CI ? 1 : 0,
  projects: [
    { name: 'desktop', testIgnore: /hant\.spec/, use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', testIgnore: /hant\.spec/, use: { ...devices['iPhone 13'], browserName: 'chromium' } },
    { name: 'hant', testMatch: /hant\.spec/, use: { ...devices['Desktop Chrome'], baseURL: 'http://127.0.0.1:4324' } },
  ],
});
