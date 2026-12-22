import type { Page, Request } from '@playwright/test';

import {
  anySize, expect, open, tabKey, test,
} from './fixtures';
import {
  knownPaths, otherSites, postsWithVideos, productionURL, sitemapPaths,
} from './site';

// What holds the site together: its navigation, the keyboard's way in, the 404 page, the
// addresses other sites link to, and the newsletter form.

// The mailing list the newsletter form sends to (Mailchimp): its account and its list.
const mailingList = { host: 'dev.us1.list-manage.com', account: '7714f14ff32085c685da2cfaa', list: '53ffa81463' };

// Fills in and sends the newsletter form of a page, and returns what the browser sent (the request
// gets no further: the tests answer every other host themselves).
const sendNewsletterForm = async (page: Page, path: string): Promise<Request> => {
  await open(page, path);
  const form = page.getByRole('main').locator('form').filter({ has: page.getByRole('textbox', { name: 'Email' }) });
  await form.getByRole('textbox', { name: 'First name' }).fill('Ada');
  await form.getByRole('textbox', { name: 'Email' }).fill('ada@example.com');
  const sent = page.waitForRequest((request) => new URL(request.url()).host === mailingList.host);
  await form.getByRole('button', { name: 'Subscribe' }).click();
  return sent;
};

test.describe('the site', () => {
  test('takes the reader to each section from the header', async ({ page }) => {
    await open(page, '/');
    const navigation = page.getByRole('navigation', { name: 'Main navigation' });
    for (const [name, url] of [['Projects', '/projects/'], ['Blog', '/blog/'], ['Publications', '/publications/']]) {
      await navigation.getByRole('link', { name }).click();
      await expect(page).toHaveURL(new RegExp(`${url}$`));
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
      await expect(navigation.getByRole('link', { name })).toHaveAttribute('aria-current', 'page');
    }
    await page.getByRole('banner').getByRole('link', { name: 'Trekhleb' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('region', { name: 'About Oleksii Trekhleb' })).toBeVisible();
  });

  test('links the author\'s profiles from the home page', async ({ page }) => {
    await open(page, '/');
    const profiles = page.getByRole('region', { name: 'About Oleksii Trekhleb' }).getByRole('link', { name: /^Oleksii Trekhleb on / });
    expect(await profiles.count()).toBeGreaterThanOrEqual(3);
    for (const link of await profiles.all()) {
      await expect(link).toHaveAttribute('href', /^https:\/\//);
    }
  });

  test('shows the year the site was built in its footer, whatever year the visitor\'s clock says', async ({ page, request }) => {
    // The year as built: in the page as served, before any script runs ("© 2026 …").
    const served = await (await request.get('/')).text();
    const builtYear = Number(served.match(/<footer[\s\S]*?©\s*(?:<!-- -->)?\s*(\d{4})/)?.[1]);
    expect(builtYear, 'the year in the footer as served').toBeGreaterThan(2000);
    // A visitor on New Year's Day, before the next daily build: the page starts up without a
    // mismatch between the page as built and as drawn (which the error check would catch).
    await page.clock.setFixedTime(new Date(`${builtYear + 1}-01-01T12:00:00Z`));
    await open(page, '/');
    await expect(page.getByRole('contentinfo')).toContainText(`© ${builtYear} `);
  });

  test('keeps the header in view down a long page', async ({ page }) => {
    await open(page, '/publications/');
    await page.getByRole('contentinfo').scrollIntoViewIfNeeded();
    const header = page.getByRole('banner');
    await expect(header).toBeInViewport();
    expect((await header.boundingBox())?.y).toBe(0);
  });

  test('offers keyboards a "Skip to content" link first', async ({ page, isMobile, browserName }) => {
    test.skip(isMobile, 'a phone has no Tab key');
    await open(page, '/projects/');
    await page.keyboard.press(tabKey(browserName));
    const skip = page.getByRole('link', { name: 'Skip to content' });
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#main$/);
  });

  test('takes the keyboard past the header with "Skip to content"', async ({ page, isMobile, browserName }) => {
    test.skip(isMobile, 'a phone has no Tab key');
    // A known bug: installHashScroll takes over the "#main" link to glide there, and so the browser
    // no longer moves the keyboard's place to the content: the next Tab lands in the header again.
    // Remove this line once it is fixed (the test then says so).
    test.fail(true, 'the skip link scrolls but leaves the keyboard in the header');
    await open(page, '/projects/');
    await page.keyboard.press(tabKey(browserName));
    await page.keyboard.press('Enter');
    await page.keyboard.press(tabKey(browserName));
    await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('main'))).toBe(true);
  });

  test.describe('at an unknown address', () => {
    // The address answers 404 (and so does its page data), which the error check records: those
    // are expected here, and no other.
    test.use({ allowedErrors: [/^404 .*\/no-such-page(\/|$)/] });

    test('answers with the 404 page and its status, and a way home', async ({ page }) => {
      const response = await page.goto('/no-such-page/', { waitUntil: 'networkidle' });
      expect(response?.status()).toBe(404);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const home = page.getByRole('main').getByRole('link', { name: /home/i }).first();
      await home.click();
      await expect(page).toHaveURL(/\/$/);
      await expect(page.getByRole('region', { name: 'About Oleksii Trekhleb' })).toBeVisible();
    });
  });

  test('keeps every known address working', anySize, async ({ request }) => {
    expect(knownPaths.length).toBeGreaterThan(50);
    const broken = (await Promise.all(knownPaths.map(async (known: string) => {
      const response = await request.get(known);
      return response.status() === 200 ? null : `${known}: ${response.status()}`;
    }))).filter(Boolean);
    expect(broken).toEqual([]);
  });

  test('keeps every known page in the sitemap, but one that tells search engines to skip it', anySize, async ({ request }) => {
    const inSitemap = new Set(await sitemapPaths(request));
    const left = knownPaths.filter((known: string) => known.endsWith('/') && !inSitemap.has(known));
    const saysNoindex = async (known: string): Promise<boolean> => (
      /<meta(?=[^>]*name="robots")(?=[^>]*noindex)[^>]*>/i.test(await (await request.get(known)).text())
    );
    const skipped = await Promise.all(left.map(saysNoindex));
    expect(left.filter((known: string, index: number) => !skipped[index])).toEqual([]);
  });

  test('tells search engines where its sitemap is', anySize, async ({ request }) => {
    const robots = await (await request.get('/robots.txt')).text();
    expect(robots).toContain(`Sitemap: ${productionURL}/sitemap-index.xml`);
  });

  // The domain trekhleb.dev (the other repos' sites live under it) is set in the repository's
  // Settings > Pages, which a deploy from GitHub Actions uses; this file names it too, as a deploy
  // from a branch (the way back, if ever needed) requires.
  test('keeps the CNAME file that holds the trekhleb.dev domain', anySize, async ({ request }) => {
    const response = await request.get('/CNAME');
    expect(response.status()).toBe(200);
    expect((await response.text()).trim()).toBe('trekhleb.dev');
  });

  test('builds no page where another repo\'s site lives', anySize, async ({ request, baseURL }) => {
    test.skip(!/127\.0\.0\.1|localhost/.test(baseURL || ''), 'on trekhleb.dev those paths are the other sites');
    const taken = (await Promise.all(otherSites.map(async (name: string) => (
      (await request.get(`/${name}/`)).status() === 404 ? null : name
    )))).filter(Boolean);
    expect(taken).toEqual([]);
  });

  test('embeds each post\'s YouTube videos, as its source has them', anySize, async ({ page }) => {
    const posts = postsWithVideos();
    expect(posts.length, 'posts with a YouTube player').toBeGreaterThan(3);
    // (The tests keep other sites out, so a player stays empty: its address is what is checked.)
    const youTubeAddresses = (frames: Element[]): string[] => frames
      .map((frame) => frame.getAttribute('src') || '')
      .filter((address) => address.includes('youtube'));
    for (const post of posts) {
      await open(page, post.path);
      const shown = await page.getByRole('main').locator('iframe').evaluateAll(youTubeAddresses);
      expect(shown, `${post.path}: its YouTube players`).toEqual(post.videos);
    }
  });

  test('opens the newsletter page and the RSS feed from the footer', async ({ page }) => {
    await open(page, '/');
    await page.getByRole('contentinfo').getByRole('link', { name: 'Subscribe', exact: true }).click();
    await expect(page).toHaveURL(/\/subscribe\/$/);
    await expect(page.getByRole('main').getByRole('textbox', { name: 'Email' })).toBeVisible();
    // The feed is a file, not one of the site's pages: the browser loads it.
    const [feed] = await Promise.all([
      page.waitForResponse((response) => new URL(response.url()).pathname === '/rss.xml'),
      page.getByRole('contentinfo').getByRole('link', { name: 'RSS', exact: true }).click(),
    ]);
    expect(feed.status()).toBe(200);
    expect(feed.headers()['content-type']).toMatch(/xml/);
  });

  test('has a newsletter form that asks for an email before anything is sent', async ({ page }) => {
    await open(page, '/subscribe/');
    const form = page.getByRole('main').locator('form');
    await expect(form.getByRole('textbox', { name: 'Email' })).toBeVisible();
    expect(await form.getByRole('textbox', { name: 'Email' }).evaluate((field: HTMLInputElement) => field.validity.valueMissing)).toBe(true);
    await expect(form.getByRole('button', { name: 'Subscribe' })).toBeVisible();
  });

  ['/subscribe/', '/', '/blog/2021/self-parking-car-evolution/'].forEach((path: string) => {
    test(`sends the newsletter form of ${path} to the mailing list, with the name and email`, async ({ page }) => {
      const request = await sendNewsletterForm(page, path);
      expect(request.method()).toBe('POST');
      const address = new URL(request.url());
      expect(`${address.protocol}//${address.host}${address.pathname}`).toBe(`https://${mailingList.host}/subscribe/post`);
      expect(address.searchParams.get('u'), 'the account').toBe(mailingList.account);
      const fields = new URLSearchParams(request.postData() || '');
      expect(fields.get('FNAME')).toBe('Ada');
      expect(fields.get('EMAIL')).toBe('ada@example.com');
      // The field bots fill in and people do not see, sent empty.
      expect(fields.get(`b_${mailingList.account}_${mailingList.list}`)).toBe('');
    });
  });

  test('sends the newsletter form with the mailing list\'s id', async ({ page }) => {
    /*
      A known bug: the form's address is written with "&amp;" in a script (SubscriptionForm.tsx),
      so browsers send the list as "amp;id=…" instead of "id=…", and the mailing list may not know
      which list a sign-up is for. Only the list's id is checked here. Remove this line once it is
      fixed (the test then says so).
    */
    test.fail(true, 'the form sends the list\'s id as "amp;id"');
    const request = await sendNewsletterForm(page, '/subscribe/');
    expect(new URL(request.url()).searchParams.get('id'), 'the list').toBe(mailingList.list);
  });
});
