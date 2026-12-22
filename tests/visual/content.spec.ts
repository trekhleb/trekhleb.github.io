import { expect, test } from '../e2e/fixtures';
import { fileName, pages, readHead } from './compare';

/*
  Every page as a reader's browser has it once its scripts have run, compared with the reference
  site's in words rather than pixels: the head (what search engines that run scripts read) and the
  accessibility tree, which is what a screen reader reads out: every heading, text, link, button
  and picture's description. A changed word shows as a text diff.
*/
test.describe('every page reads as it did', () => {
  // The 404 page answers with its status, which the error check records.
  test.use({ allowedErrors: [/^404 .*\/404\//] });

  pages.forEach((pagePath: string) => {
    test(pagePath, async ({ page }) => {
      await page.goto(pagePath, { waitUntil: 'networkidle' });
      expect((await readHead(page)).join('\n')).toMatchSnapshot(`${fileName(pagePath)}-head.txt`);
      // As text, compared exactly (toMatchAriaSnapshot would wait out its 60 s on a page that
      // changed before failing).
      expect(await page.locator('body').ariaSnapshot()).toMatchSnapshot(`${fileName(pagePath)}-aria.yml`);
    });
  });
});
