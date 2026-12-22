import { expect, test } from '../e2e/fixtures';
import { fileName, pages, readHead } from './compare';

/*
  What search engines read, compared with the reference site's (see playwright.visual.config.ts):
  every page's head and outline as served (scripts off, the way most crawlers see a page), and the
  sitemap, RSS feed and robots.txt. Any change, a word in a description or a page gone from the
  sitemap, fails with a text diff.
*/
test.describe('search engines read every page as they did', () => {
  test.use({ javaScriptEnabled: false, allowedErrors: [/^404 .*\/404\//] });

  pages.forEach((pagePath: string) => {
    test(pagePath, async ({ page }) => {
      await page.goto(pagePath);
      const outline = await page.evaluate(() => [...document.querySelectorAll('h1, h2, h3')]
        .map((heading) => `${heading.tagName.toLowerCase()}${heading.id ? `#${heading.id}` : ''}: ${(heading.textContent || '').trim()}`));
      const read = [...await readHead(page), ...outline].join('\n');
      expect(read).toMatchSnapshot(`${fileName(pagePath)}-seo.txt`);
    });
  });

  // The files search engines and feed readers fetch; their build times left out.
  ['/sitemap-index.xml', '/sitemap-0.xml', '/rss.xml', '/robots.txt'].forEach((file: string) => {
    test(file, async ({ request }) => {
      // There to compare (a reference taken from a 404 page would compare nothing).
      const response = await request.get(file);
      expect(response.status(), `${file} answers`).toBe(200);
      const text = (await response.text())
        .replace(/<lastBuildDate>[^<]*<\/lastBuildDate>/, '<lastBuildDate/>');
      // A sitemap's order is not its content: one address per line, sorted.
      const content = file.startsWith('/sitemap')
        ? [...text.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url).sort().join('\n')
        : text;
      expect(content).toMatchSnapshot(`${file.slice(1).replace(/\./g, '-')}.txt`);
    });
  });
});
