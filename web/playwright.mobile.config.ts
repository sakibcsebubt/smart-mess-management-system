import { defineConfig } from "@playwright/test";

// The mobile app's own screens, rendered in a browser against the real API.
export default defineConfig({
  testDir: "e2e-mobile",
  timeout: 90_000,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: "http://localhost:8081",
    viewport: { width: 390, height: 844 },
    actionTimeout: 10_000,
    trace: "retain-on-failure",
    // Phones have no CORS, and the API is not meant to be called from other websites.
    launchOptions: { args: ["--disable-web-security"] },
  },
});
