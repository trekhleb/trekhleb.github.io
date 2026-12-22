import { defineConfig, devices } from '@playwright/test';

/*
  Browser tests (tests/e2e): the site in Chrome, Safari and Firefox, on desktops and phones, used
  from outside the way a visitor uses it: by the roles, names and words a visitor sees (only a few
  readers in read.ts follow the markup of the cards), so they hold for a rewrite that keeps them.
  - `npm run build --ignore-scripts && npm run test:e2e`: a build with the star counts in the repo
    (as pull requests do in CI), served by `npm run serve` on port 9333 (PORT=… for another);
  - `BASE_URL=https://trekhleb.dev npm run test:e2e`: the live site;
  - `npm run test:e2e -- tests/e2e/blog.spec.ts --project=desktop`: one file, in one browser.
  CI runs them on every build, and deploys only when they pass. A run leaves a report with a
  step-by-step trace of each failure: `npx playwright show-report`.
*/
const port = Number(process.env.PORT || 9333);
const baseURL = (process.env.BASE_URL || `http://127.0.0.1:${port}`).replace(/\/$/, '');
const desktop = { viewport: { width: 1280, height: 800 } };

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // A retry tells a flaky test (reported as "flaky") from a broken page, which fails twice.
  retries: process.env.CI ? 1 : 0,
  // A check waits up to 10 s for the page to come right (5 s by default): CI's machines are slow,
  // and Safari on a phone takes a while to move to another page there. A broken page still fails.
  expect: { timeout: 10_000 },
  // A test has a minute on CI (30 s here). CI's machine has 4 CPUs: Safari there, decoding every
  // picture of the heaviest pages for one test, can keep another test's page from loading for over
  // 30 s.
  timeout: process.env.CI ? 60_000 : 30_000,
  // On CI, the github reporter: failures as notes on the code (and, as it prints nothing itself,
  // Playwright adds its dot reporter: a dot per test as the run goes).
  reporter: [
    [process.env.CI ? 'github' : 'list'],
    ['html', { open: 'never' }],
  ],
  use: {
    baseURL,
    // On CI, a trace of the retry of a failed test (recording every test's slows the run down).
    trace: process.env.CI ? 'on-first-retry' : 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  // Tests tagged @any-size (fixtures.ts) come out the same in any browser and at any size, so they
  // run once, in desktop Chrome.
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], ...desktop } },
    { name: 'phone', use: { ...devices['Pixel 7'] }, grepInvert: /@any-size/ },
    { name: 'iphone', use: { ...devices['iPhone 15'] }, grepInvert: /@any-size/ },
    {
      name: 'desktop-safari',
      use: { ...devices['Desktop Safari'], ...desktop },
      grepInvert: /@any-size/,
    },
    {
      name: 'desktop-firefox',
      use: { ...devices['Desktop Firefox'], ...desktop },
      grepInvert: /@any-size/,
    },
  ],
  // This checkout's build, unless BASE_URL names a site: never a server already running on the
  // port, which may be another build.
  webServer: process.env.BASE_URL ? undefined : {
    command: `npm run serve -- --host 127.0.0.1 --port ${port}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
