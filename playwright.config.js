'use strict';
process.env.PLAYWRIGHT_BROWSERS_PATH ||= '/tmp/safetap-playwright-browsers';
const {defineConfig, devices} = require('@playwright/test');
module.exports = defineConfig({
  testDir: './test/browser', workers: 1, fullyParallel: false,
  use: {baseURL: 'http://127.0.0.1:3107', screenshot: 'only-on-failure', trace: 'retain-on-failure'},
  projects: [
    {name: 'desktop', use: {...devices['Desktop Chrome']}},
    {name: 'mobile', use: {...devices['Pixel 7']}},
  ],
  webServer: {command: 'node test/browser/server.cjs', url: 'http://127.0.0.1:3107/health', reuseExistingServer: false},
});
