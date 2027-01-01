import { defineConfig, devices } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { isDisposableTestDatabase } from "../lib/db/testDatabaseSafety";
import { localEnv } from "../scripts/lib/localEnv.mjs";
process.chdir(fileURLToPath(new URL("..", import.meta.url)));
const cwd = fileURLToPath(new URL("..", import.meta.url));
const production = process.env.SITEOPS_TOOLS_PRODUCTION === "1";
const database = process.env.SITEOPS_SCRATCH_DB_URL;
if (!database)
  throw new Error(
    "Set SITEOPS_SCRATCH_DB_URL to the disposable loopback tools database.",
  );
if (!isDisposableTestDatabase(database))
  throw new Error(
    "Tools browser tests only allow the disposable local siteops_tools_test database.",
  );
export default defineConfig({
  testDir: ".",
  testMatch: production
    ? ["tools-inventory.spec.ts", "offline-saving.spec.ts", "tools-pwa.spec.ts", "pwa-resilience.spec.ts", "overlays.spec.ts", "instant-tabs.spec.ts", "screens.spec.ts", "clicks.spec.ts", "flows.spec.ts"]
    : "tools-inventory.spec.ts",
  // Each test has its own people, sites and tools.
  fullyParallel: production,
  // The dev server compiles pages on demand and cannot serve several at once.
  workers: production ? 6 : 1,
  timeout: 60000,
  outputDir: "/tmp/siteops-tools-browser-results",
  reporter: "list",
  use: { baseURL: "http://127.0.0.1:3107", trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      cwd,
      command: "node e2e/fixtures/tools-auth-server.mjs",
      url: "http://127.0.0.1:55440/health",
      reuseExistingServer: false,
    },
    {
      cwd,
      command: production
        ? "npx next start -H 127.0.0.1 -p 3107"
        : "npx next dev --webpack -H 127.0.0.1 -p 3107",
      url: "http://127.0.0.1:3107/auth/sign-in",
      reuseExistingServer: false,
      timeout: 120000,
      env: {
        ...localEnv(database),
        SITEOPS_TOOLS_E2E: "1",
      },
    },
  ],
});
