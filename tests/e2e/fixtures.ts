import { expect, Page, test as base } from '@playwright/test';

export { expect };

/*
  Every test's page comes with these, without asking (a test that only asks the server, with
  `request`, opens no page and gets none of them):
  - nothing leaves the site under test: analytics and anything else from another host gets an
    empty answer, so the tests count no visits and never wait on someone else's server;
  - a script error, a React error (a page that renders differently in the browser than it was
    built, say), any other error a page logs, or a request to the site that fails ("404 <address>",
    or one that gets no answer at all) fails the test, with the page's address. A test that expects
    one declares it: test.use({ allowedErrors: [/…/] }).
*/
/*
  A known bug, allowed until it is fixed: the footer's RSS link is a page link, so a browser that
  prefetches pages with a plain request (Safari, now and then) asks for /rss.xml's page data, which
  is not there. Remove this line once the link is a plain one.
*/
const knownErrors = [/^404 .*\/page-data\/rss\.xml\/page-data\.json$/];

export const test = base.extend<{ allowedErrors: RegExp[] }>({
  allowedErrors: [[], { option: true }],
  page: async ({ page, baseURL, allowedErrors }, use): Promise<void> => {
    const errors: string[] = [];
    const record = (error: string): void => {
      if (![...knownErrors, ...allowedErrors].some((allowed: RegExp) => allowed.test(error))) {
        errors.push(`${page.url()}: ${error}`);
      }
    };
    const site = new URL(baseURL || '').origin;
    page.on('pageerror', (error: Error) => record(`${error.name}: ${error.message}`));
    // A failed request names its address (the console's "Failed to load resource" line does not).
    page.on('response', (response) => {
      if (response.status() >= 400 && new URL(response.url()).origin === site) {
        record(`${response.status()} ${response.url()}`);
      }
    });
    // A request that gets no answer: dropped or refused. One the page itself cancels (a prefetch
    // cut short by leaving the page) is no failure.
    page.on('requestfailed', (request) => {
      const reason = request.failure()?.errorText || '';
      if (new URL(request.url()).origin === site && !/abort|cancel/i.test(reason)) {
        record(`no answer (${reason}) ${request.url()}`);
      }
    });
    page.on('console', (message) => {
      if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) {
        record(message.text());
      }
    });
    // Every other host's address (matched by a pattern, which the browser's side of Playwright
    // checks, so the site's own requests do not each wait on this process).
    const otherHosts = new RegExp(`^(?!${site.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:/|$))https?://`);
    await page.route(otherHosts, (route) => route.fulfill({
      status: 204,
      // Readable from the page, as the real answer would be: a script that fetches it logs no
      // error.
      headers: { 'access-control-allow-origin': '*' },
    }));
    await use(page);
    expect(errors, 'errors on the page').toEqual([]);
  },
});

/*
  Opens a page and waits until it has settled: loaded, its scripts run and the page taken over by
  them (hydrated). Playwright discourages waiting for the network to go quiet in apps that keep
  talking to a server; a static page goes quiet once its scripts are in, which is the moment a
  regression like "?sort= forgotten after the scripts start" shows.
*/
export const open = async (page: Page, path: string): Promise<void> => {
  const response = await page.goto(path, { waitUntil: 'networkidle' });
  expect(response?.status(), `${path} answers`).toBe(200);
};

// Tests that come out the same in any browser and at any screen size: they run once, in desktop
// Chrome; every other project skips them (see playwright.config.ts).
export const anySize = { tag: '@any-size' };

// The key that moves through links and buttons: Tab, but in Safari on a Mac Tab moves through
// links only with Option held (its default setting); Option changes nothing elsewhere.
export const tabKey = (browserName: string): string => (browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
