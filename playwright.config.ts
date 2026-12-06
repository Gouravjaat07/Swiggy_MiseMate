import { defineConfig, devices } from '@playwright/test';

// Swiggy MiseMate browser E2E suite (Flows 1-9).
//
// Prerequisites on the machine that runs these specs:
//   1. MongoDB replica set reachable by the API (transactions required).
//   2. Seeded demo catalog: `npm run seed:demo` against the DEV database.
//   3. Terminal A: `npm run dev:api`   (default http://localhost:3001)
//   4. Terminal B: `npm run dev`       (default http://localhost:3000, proxies /api)
//   5. Optional worker for job assertions: `npm run dev:worker`
//   6. For the admin spec: E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD of an ADMIN user
//      (create one with `npm run create-admin`); otherwise those tests skip.
//
// Run: `npm run test:e2e`
export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '*.spec.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90000,
  expect: { timeout: 15000 },
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
});
