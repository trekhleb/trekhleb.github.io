import type { Locator, Page } from '@playwright/test';

import {
  anySize, expect, open, test,
} from './fixtures';
import {
  countNextTo, expectJustBelowHeader, outOfOrder, readPosts, recordAttribute, scrollLanded,
} from './read';
import { productionURL, sitemapPaths } from './site';

// The blog: its list, each post's links to the next ones, the table of contents and code blocks.

/*
  The post the tests of a post's parts read: a long one, from 2021, with a table of contents, code
  blocks and wide pictures. (Whichever post is newest changes, and may have none of these.)
*/
const samplePost = '/blog/2021/self-parking-car-evolution/';

const tableOfContents = (page: Page): Locator => page.getByRole('navigation', { name: 'Table of contents' });

test.describe('the blog', () => {
  test('lists every post, newest first, as many as beside the heading and in the sitemap', anySize, async ({ page, request }) => {
    const posts = await readPosts(page);
    expect(posts.length).toBeGreaterThan(20);
    expect(await countNextTo(page.locator('main'), 'Blog')).toBe(posts.length);
    // Each with its date (without them, any order would pass for the newest first).
    expect(posts.filter((post) => !/^\d{4}-\d{2}-\d{2}$/.test(post.date)), 'posts listed without a date').toEqual([]);
    expect(outOfOrder(posts, (post) => post.date, 'down', (post) => post.title), 'newest first').toEqual([]);
    const inSitemap = (await sitemapPaths(request)).filter((path: string) => /^\/blog\/.+/.test(path));
    expect(posts.map((post) => post.path).sort()).toEqual(inSitemap.sort());
  });

  test('links each post to the ones before and after it in the list', async ({ page }) => {
    const posts = await readPosts(page);
    const [newer, post, older] = posts;
    await page.getByRole('link', { name: post.title, exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(post.title);
    const more = page.getByRole('navigation', { name: 'More articles' });
    await expect(more.getByRole('link', { name: /^Newer post/ })).toHaveAttribute('href', newer.path);
    await expect(more.getByRole('link', { name: /^Older post/ })).toHaveAttribute('href', older.path);
    await more.getByRole('link', { name: /^Older post/ }).click();
    await expect(page).toHaveURL(new RegExp(`${older.path}$`));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(older.title);
  });

  test('takes the reader back to their place in the list, and forward to the post again', async ({ page }) => {
    const posts = await readPosts(page);
    // A post well down the list, so the list scrolls to it.
    const post = posts[Math.min(15, posts.length - 1)];
    const link = page.getByRole('link', { name: post.title, exact: true });
    await link.evaluate((element: Element) => element.scrollIntoView({ block: 'center' }));
    expect(await page.evaluate(() => window.scrollY), 'scrolled down the list').toBeGreaterThan(500);
    await link.click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(post.title);
    await page.goBack();
    await expect(page).toHaveURL(/\/blog\/$/);
    await expect(link, 'back where the reader left the list').toBeInViewport();
    await page.goForward();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(post.title);
  });

  test('takes the reader to a section from the table of contents', async ({ page, isMobile }) => {
    test.skip(isMobile, 'the table of contents is beside the post, on wide screens');
    // It hangs in the margin beside the article from 1440px.
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, samplePost);
    const entry = tableOfContents(page).getByRole('link').nth(2);
    const href = await entry.getAttribute('href') || '';
    await entry.click();
    // The address has the anchor percent-encoded ("%EF%B8%8F" for an emoji's part).
    await expect.poll(() => decodeURIComponent(new URL(page.url()).hash)).toBe(href);
    // It glides there in about a quarter of a second, and stops just below the sticky header.
    await expect.poll(() => scrollLanded(page)).toBe(true);
    await expectJustBelowHeader(page.locator(`[id="${decodeURIComponent(href.slice(1))}"]`));
    await expect(entry).toHaveAttribute('aria-current', 'location');
  });

  test('marks the section being read in the table of contents, as the reader scrolls', async ({ page, isMobile }) => {
    test.skip(isMobile, 'the table of contents is beside the post, on wide screens');
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, samplePost);
    const entries = tableOfContents(page).getByRole('link');
    // Scrolled by the reader (not through the contents) until a section's heading is just below
    // the sticky header: its entry is the one marked.
    const readFrom = async (entry: Locator): Promise<void> => {
      const id = decodeURIComponent((await entry.getAttribute('href') || '').slice(1));
      await page.locator(`[id="${id}"]`).evaluate((heading: Element) => {
        window.scrollBy(0, heading.getBoundingClientRect().top - 60);
      });
      await expect(entry).toHaveAttribute('aria-current', 'location');
    };
    await readFrom(entries.nth(3));
    await readFrom(entries.nth(1));
    await expect(tableOfContents(page).locator('[aria-current]')).toHaveCount(1);
  });

  test('zooms a post\'s picture over the page on a click, and puts it back with Escape or a tap', async ({ page, isMobile }) => {
    await open(page, samplePost);
    /*
      Zoomed, the picture shows over the page, in the middle of the screen, as big as the screen
      allows but for a margin: on a desktop, bigger; on a phone, where it already takes the whole
      width, no bigger. (A copy of it does, while it waits hidden in its place: this finds whichever
      shows.)
    */
    const picture = page.getByRole('img', { name: 'Sigmoid graph', exact: true }).last();
    // Below the sticky header, away from the middle of the screen, loaded.
    await picture.evaluate((image: HTMLElement) => {
      window.scrollBy(0, image.getBoundingClientRect().top - 100);
    });
    const isLoaded = (image: HTMLImageElement): boolean => image.complete && image.naturalWidth > 0;
    await expect.poll(() => picture.evaluate(isLoaded)).toBe(true);
    const before = await picture.boundingBox();
    if (!before) {
      throw new Error('the picture is not on the page');
    }
    const middle = (page.viewportSize()?.height || 0) / 2;
    await picture.click();
    // In the middle of the screen, and standing still.
    await expect.poll(async () => {
      const box = await picture.boundingBox();
      await page.waitForTimeout(200);
      const later = await picture.boundingBox();
      return !!box && Math.abs(box.y + box.height / 2 - middle) <= 2
        && JSON.stringify(box) === JSON.stringify(later);
    }, { timeout: 10_000 }).toBe(true);
    if (!isMobile) {
      expect((await picture.boundingBox())?.width).toBeGreaterThan(before.width + 20);
    }
    /*
      Back in its place, as it was (its size and where it stands across, within a pixel; how far
      down may change, as a GIF above that loads late pushes the text down): a tap on it on a phone
      (which has no keys); Escape on a desktop, again if the zoom still took itself for opening
      (once closed, Escape does nothing).
    */
    const isBack = async (): Promise<boolean> => {
      // The zoomed copy gone (on a phone it has the picture's own size and place across).
      if (await page.getByRole('img', { name: 'Sigmoid graph', exact: true }).count() !== 1) {
        return false;
      }
      const box = await picture.boundingBox();
      return !!box && Math.abs(box.width - before.width) <= 1
        && Math.abs(box.height - before.height) <= 1 && Math.abs(box.x - before.x) <= 1;
    };
    if (isMobile) {
      await picture.click();
      await expect.poll(isBack).toBe(true);
    } else {
      await expect(async () => {
        await page.keyboard.press('Escape');
        await expect.poll(isBack, { timeout: 1500 }).toBe(true);
      }).toPass({ timeout: 15_000 });
    }
    await expect(page.getByRole('img', { name: 'Sigmoid graph', exact: true })).toHaveCount(1);
  });

  test('zooms a post\'s picture from the keyboard, and puts it back with Escape', async ({ page, isMobile }) => {
    test.skip(isMobile, 'a phone has no keyboard');
    await open(page, samplePost);
    const picture = page.getByRole('img', { name: 'Sigmoid graph', exact: true }).last();
    await picture.evaluate((image: HTMLElement) => image.scrollIntoView({ block: 'center' }));
    const isLoaded = (image: HTMLImageElement): boolean => image.complete && image.naturalWidth > 0;
    await expect.poll(() => picture.evaluate(isLoaded)).toBe(true);
    const before = await picture.boundingBox();
    if (!before) {
      throw new Error('the picture is not on the page');
    }
    // Tab reaches it (in the keyboard's way through the page); Enter zooms it (bigger, over it).
    await expect(picture).toHaveAttribute('tabindex', '0');
    await picture.focus();
    await expect(picture).toBeFocused();
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await picture.boundingBox())?.width || 0, 'zoomed in (px wide)').toBeGreaterThan(before.width + 20);
    // Escape, again if the zoom still took itself for opening: back in its place, alone, as it was.
    const isBack = async (): Promise<boolean> => {
      if (await page.getByRole('img', { name: 'Sigmoid graph', exact: true }).count() !== 1) {
        return false;
      }
      const box = await picture.boundingBox();
      return !!box && Math.abs(box.width - before.width) <= 1
        && Math.abs(box.height - before.height) <= 1 && Math.abs(box.x - before.x) <= 1;
    };
    await expect(async () => {
      await page.keyboard.press('Escape');
      await expect.poll(isBack, { timeout: 1500 }).toBe(true);
    }).toPass({ timeout: 15_000 });
  });

  test('lets the keyboard scroll a wide code block sideways', async ({ page, isMobile }) => {
    test.skip(isMobile, 'a phone scrolls it with a finger');
    await open(page, samplePost);
    // The first code block wider than its box.
    const blocks = page.getByRole('main').locator('pre');
    const index = await blocks.evaluateAll((all: Element[]) => all.findIndex((block) => (
      block.scrollWidth > block.clientWidth
    )));
    expect(index, 'a wide code block in the post').toBeGreaterThanOrEqual(0);
    const block = blocks.nth(index);
    // In the keyboard's way through the page (Tab reaches it), and scrolled by the arrow keys.
    await expect(block).toHaveAttribute('tabindex', '0');
    await block.focus();
    await expect(block).toBeFocused();
    const scrolled = (): Promise<number> => block.evaluate((element) => element.scrollLeft);
    const start = await scrolled();
    for (let press = 0; press < 3; press += 1) {
      await page.keyboard.press('ArrowRight');
    }
    await expect.poll(scrolled, 'scrolled sideways (px)').toBeGreaterThan(start);
  });

  test('copies a code block with its "Copy" button', async ({ page, context, browserName }) => {
    // Reading the clipboard back takes Chromium's permissions. In Safari and Firefox, the button's
    // "Copied" (which it shows once the browser has taken the text) is what is checked.
    const readBack = browserName === 'chromium';
    if (readBack) {
      await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    }
    await open(page, samplePost);
    // The first code block and its button (found by where it is: its name changes once clicked).
    const block = page.getByRole('main').locator('pre').first();
    const code = await block.innerText();
    const button = block.locator('..').getByRole('button');
    // Every label the button takes from here on: "Copied" for 1.6 s, then its own again (a
    // moment that a check made after the click can miss: Firefox's click can return late).
    const labels = await recordAttribute(button, 'aria-label');
    // A picture above it that loads late (a GIF has no size set) can push the button from under
    // the pointer between aiming and clicking: then the click goes again.
    await expect(async () => {
      await button.click();
      await expect.poll(labels, { timeout: 2000 }).toContain('Copied');
    }).toPass({ timeout: 15_000 });
    await expect.poll(async () => (await labels()).at(-1), 'the button\'s label after a moment').toBe('Copy code to clipboard');
    if (readBack) {
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(code);
    }
  });

  test('copies a code block from the keyboard too', async ({
    page, context, browserName, isMobile,
  }) => {
    test.skip(isMobile, 'a phone has no keyboard');
    const readBack = browserName === 'chromium';
    if (readBack) {
      await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    }
    await open(page, samplePost);
    const block = page.getByRole('main').locator('pre').first();
    const code = await block.innerText();
    const button = block.locator('..').getByRole('button');
    const labels = await recordAttribute(button, 'aria-label');
    await button.focus();
    await page.keyboard.press('Enter');
    await expect.poll(labels).toContain('Copied');
    if (readBack) {
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(code);
    }
  });

  test('has an RSS feed of the posts', anySize, async ({ page, request }) => {
    const posts = await readPosts(page);
    const feed = await (await request.get('/rss.xml')).text();
    const items = [...feed.matchAll(/<item>[\s\S]*?<link>([^<]+)<\/link>[\s\S]*?<\/item>/g)]
      .map(([, link]) => link.replace(productionURL, ''));
    expect(items.sort()).toEqual(posts.map((post) => post.path).sort());
  });
});
