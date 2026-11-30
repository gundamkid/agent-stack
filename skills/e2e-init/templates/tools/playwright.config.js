const { defineConfig } = require('@playwright/test');

const out = process.env.E2E_OUT || 'reports/tmp';

module.exports = defineConfig({
  testDir: './specs',
  timeout: 90000,
  retries: 1, // a pass on retry is reported as "flaky", never hidden
  workers: 1,
  reporter: [['list'], ['json', { outputFile: `${out}/results.json` }]],
  outputDir: `${out}/artifacts`,
  use: {
    baseURL: process.env.E2E_BASE_URL,
    headless: true,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
});
