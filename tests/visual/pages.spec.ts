import type { Page } from '@playwright/test';

import { expect, test } from '../e2e/fixtures';
import { fileName, pages } from './compare';

/*
  Every page as a picture, compared with the reference site's (see playwright.visual.config.ts),
  whole: scrolled through, every picture it shows loaded. And two lists as a reader may leave them,
  which their addresses keep: one sorted, and one filtered, with its button to clear the filters.
*/
const lists = ['/projects/?sort=starsDesc', '/publications/?type=Featured&publisher=HackerNews'];

/*
  Opens a page and brings all of it in: every picture it shows loaded and decoded (lazy ones too,
  and ones that have no size until they load), the fonts ready, and back at the top. Pictures that a
  clipping box (a carousel) holds out of sight are left: no picture of the page shows them, and a
  page with hundreds of them is more than a browser can load at once. Lazy loading itself is the
  browser tests' to check (every-page.spec.ts).
*/
const settle = async (page: Page, pagePath: string): Promise<void> => {
  await page.goto(pagePath, { waitUntil: 'networkidle' });
  await page.evaluate(async () => {
    const pause = (ms: number): Promise<void> => new Promise((resolve) => {
      setTimeout(resolve, ms);
    });
    // Content that appears as it scrolls into view: scroll through the page once.
    const step = Math.round(window.innerHeight * 0.8);
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await pause(60);
    }
    // Whether a box lies outside a clipping box. One with no size yet (a picture still loading)
    // is where it starts.
    const isOutside = (box: DOMRect, clip: DOMRect): boolean => (box.width && box.height
      ? box.right <= clip.left || box.left >= clip.right
        || box.bottom <= clip.top || box.top >= clip.bottom
      : box.left < clip.left || box.left > clip.right
        || box.top < clip.top || box.top > clip.bottom);
    const isOnShow = (image: HTMLImageElement): boolean => {
      const box = image.getBoundingClientRect();
      for (let parent = image.parentElement; parent; parent = parent.parentElement) {
        const style = window.getComputedStyle(parent);
        const clips = style.overflowX !== 'visible' || style.overflowY !== 'visible';
        if (clips && isOutside(box, parent.getBoundingClientRect())) {
          return false;
        }
      }
      return true;
    };
    const shown = [...document.images].filter(isOnShow);
    shown.forEach((image) => image.setAttribute('loading', 'eager'));
    await Promise.all(shown.map((image) => (image.complete ? undefined : new Promise((resolve) => {
      image.addEventListener('load', resolve, { once: true });
      image.addEventListener('error', resolve, { once: true });
      setTimeout(resolve, 15_000);
    }))));
    await Promise.all(shown.map((image) => image.decode().catch(() => undefined)));
    await document.fonts.ready;
    window.scrollTo(0, 0);
    // Two frames: the page drawn again at the top.
    await new Promise((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(resolve));
    });
  });
  // Chrome redraws scaled-down pictures at full quality a moment after a scroll.
  await page.waitForTimeout(1000);
};

// Pages longer than this are pictured in slices of it: Safari takes no picture over 32,767px.
const sliceHeight = 16_000;

test.describe('every page looks as it did', () => {
  // The 404 page answers with its status, which the error check records.
  test.use({ allowedErrors: [/^404 .*\/404\//] });

  [...pages, ...lists].forEach((pagePath: string) => {
    test(pagePath, async ({ page }) => {
      await settle(page, pagePath);
      // Moving pictures (animated GIFs, videos, canvases) are boxed out: a frame caught a moment
      // earlier or later is no change. The browser tests check that they load.
      const mask = [page.locator('img[src$=".gif"], video, canvas')];
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      if (height <= sliceHeight) {
        await expect(page).toHaveScreenshot(`${fileName(pagePath)}.png`, { fullPage: true, mask });
        return;
      }
      // Every slice is compared, and each one that differs is reported.
      const width = page.viewportSize()?.width || 0;
      for (let top = 0, slice = 1; top < height; top += sliceHeight, slice += 1) {
        const clip = {
          x: 0, y: top, width, height: Math.min(sliceHeight, height - top),
        };
        await expect.soft(page).toHaveScreenshot(`${fileName(pagePath)}--${slice}.png`, { fullPage: true, clip, mask });
      }
    });
  });
});
