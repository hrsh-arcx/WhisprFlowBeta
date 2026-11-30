import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir:"tests/e2e",fullyParallel:false,workers:1,
  use:{baseURL:"http://localhost:3000",trace:"retain-on-failure"},
  webServer:{command:"npm start",url:"http://localhost:3000/api/health",reuseExistingServer:!process.env.CI,timeout:30000},
  projects:[{name:"chromium",use:{...devices["Desktop Chrome"]}}]
});
