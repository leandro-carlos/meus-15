import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 45000,
  expect: { timeout: 10000 },
  reporter: "list",
  use: {
    baseURL: "http://localhost:5174",
    browserName: "chromium",
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "node --import tsx tests/start-api.ts",
      url: "http://127.0.0.1:3002/api/v1/health",
      reuseExistingServer: false,
      timeout: 60000,
    },
    {
      command: "npx vite --config tests/vite.config.ts",
      url: "http://localhost:5174",
      reuseExistingServer: false,
      timeout: 60000,
    },
  ],
});
