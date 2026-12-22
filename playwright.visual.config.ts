import { defineConfig, devices } from '@playwright/test';

/*
  Visual comparison (tests/visual), for an upgrade or a big change: every page in Chrome, Safari
  and Firefox, on a desktop and a phone (and in Chrome at 1440px and 768px too), compared pixel by
  pixel with the same page of a reference build, plus what each page says (its head, its
  accessibility tree) and the sitemap, feed and robots.txt, word by word. Any difference fails.

  1. The reference: the site as it was (master), built in another folder with its own Node and
     this checkout's star counts (`--ignore-scripts` skips fetching fresh ones), and served:
       git worktree add ../site-reference master && cd ../site-reference && nvm install && npm ci
       cp <this checkout>/src/data/__generated__/projectStars.json src/data/__generated__/
       npm run build --ignore-scripts && npx gatsby serve --host 127.0.0.1 --port 8199
     Then, here, with this checkout's tests (in another terminal: `nvm use` first, as the tests
     need this checkout's Node):
       BASE_URL=http://127.0.0.1:8199 npm run test:visual -- --update-snapshots=all
  2. The noise: the reference compared with itself. A difference that comes and goes (how the
     browser draws a scaled-down picture at a given moment) passes on a retry and is reported as
     flaky; one that fails here every time is the browser's, not the site's. Keep its report, as
     step 3 writes over it:
       BASE_URL=http://127.0.0.1:8199 npm run test:visual
       mv playwright-report-visual playwright-report-visual-noise
  3. The change: build this checkout the same way and compare. A page that fails here (and did
     not every time in step 2), or is flaky here and not in step 2, may have changed: look at its
     pictures in the report.
       npm run build --ignore-scripts && npm run test:visual
  Then stop the reference's server and remove its folder (--force: the star counts copied into it
  in step 1 changed a file git tracks): git worktree remove --force ../site-reference

  About 820 tests, up to three tries each: one at a time by default, which a small machine needs;
  WORKERS=2 (or more) runs them side by side, given the memory. PORT=… serves step 3 on another
  port than 9333.

  `npx playwright show-report playwright-report-visual` shows each difference: the reference, the
  new page and the difference between them. The reference stays in .visual-reference/ (not in
  git). Not the live site as a reference: there, the posts' pictures from other repos' sites on
  trekhleb.dev load, which local runs leave out, and GitHub's star counts have moved.
*/
const port = Number(process.env.PORT || 9333);
const baseURL = (process.env.BASE_URL || `http://127.0.0.1:${port}`).replace(/\/$/, '');
const desktop = { viewport: { width: 1280, height: 800 } };
// The pictures of the pages, in every browser and size; what the pages say, once.
const picturesOnly = /pages\.spec\.ts/;

export default defineConfig({
  testDir: 'tests/visual',
  snapshotPathTemplate: '.visual-reference/{projectName}/{arg}{ext}',
  outputDir: 'test-results-visual',
  // A reference missing (a new page, a page grown into slices) fails, rather than being written
  // on the fly; `--update-snapshots=all` writes the reference (step 1).
  updateSnapshots: 'none',
  // Each retry is a fresh page. A difference that comes and goes passes on one and is reported as
  // flaky, while a real change fails every try. (A very long page's first capture, which takes
  // two pictures of it in a row, can also run out of time on a small machine.) A flaky page still
  // fails the run, so that it is looked at: one flaky here and not in step 2 may have changed.
  retries: 2,
  failOnFlakyTests: true,
  // A whole long page is a big picture: one at a time by default, so a small machine copes.
  workers: Number(process.env.WORKERS || 1),
  timeout: 180_000,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report-visual' }]],
  expect: {
    // A whole long page takes a while to picture, twice over to be sure it has settled.
    timeout: 60_000,
    toHaveScreenshot: {
      // Any changed pixel counts.
      maxDiffPixels: 0,
      threshold: 0,
      animations: 'disabled',
      caret: 'hide',
      scale: 'css',
    },
  },
  use: { baseURL },
  projects: [
    { name: 'chrome-desktop', use: { ...devices['Desktop Chrome'], ...desktop } },
    { name: 'chrome-mobile', use: { ...devices['Pixel 7'] }, testMatch: picturesOnly },
    {
      name: 'safari-desktop',
      use: { ...devices['Desktop Safari'], ...desktop },
      testMatch: picturesOnly,
    },
    { name: 'safari-mobile', use: { ...devices['iPhone 15'] }, testMatch: picturesOnly },
    {
      name: 'firefox-desktop',
      use: { ...devices['Desktop Firefox'], ...desktop },
      testMatch: picturesOnly,
    },
    // Playwright has no mobile mode for Firefox: a phone's size and touch.
    {
      name: 'firefox-mobile',
      use: { browserName: 'firefox', viewport: { width: 412, height: 839 }, hasTouch: true },
      testMatch: picturesOnly,
    },
    // The layouts in between: a post's table of contents in the margin (from 1440px), and a
    // tablet's two columns.
    {
      name: 'chrome-wide',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
      testMatch: picturesOnly,
    },
    {
      name: 'chrome-tablet',
      use: { ...devices['Desktop Chrome'], viewport: { width: 768, height: 1024 } },
      testMatch: picturesOnly,
    },
  ],
  // The site under test, unless BASE_URL names one: never one already running on the port, which
  // may be another build.
  webServer: process.env.BASE_URL ? undefined : {
    command: `npm run serve -- --host 127.0.0.1 --port ${port}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
