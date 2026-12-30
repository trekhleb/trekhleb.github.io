import type { Page } from '@playwright/test';

import { anySize, expect, test } from './fixtures';
import { allPagePaths, productionURL, sitemapPaths } from './site';

/*
  What search engines and link previews read: every page as it is served, before any script runs
  (most crawlers run none), plus the sitemap, the RSS feed and robots.txt.
*/

type PageTags = {
  path: string,
  status: number,
  lang: string,
  title: string,
  description: string,
  canonical: string,
  robots: string,
  og: Record<string, string>,
  twitterCard: string,
  structuredData: string[],
  mainHeadings: number,
};

// The tags of a page as served, read by the browser with scripts off.
const readTags = async (page: Page, path: string): Promise<PageTags> => {
  const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
  const status = response?.status() || 0;
  return page.evaluate(({ pagePath, pageStatus }): PageTags => {
    const meta = (selector: string): string => document.querySelector(selector)?.getAttribute('content') || '';
    return {
      path: pagePath,
      status: pageStatus,
      lang: document.documentElement.lang,
      title: document.title,
      description: meta('meta[name="description"]'),
      canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') || '',
      robots: meta('meta[name="robots"]'),
      og: Object.fromEntries([...document.querySelectorAll('meta[property^="og:"]')]
        .map((tag) => [tag.getAttribute('property') || '', tag.getAttribute('content') || ''])),
      twitterCard: meta('meta[name="twitter:card"]'),
      structuredData: [...document.querySelectorAll('script[type="application/ld+json"]')]
        .map((script) => script.textContent || ''),
      mainHeadings: document.querySelectorAll('h1').length,
    };
  }, { pagePath: path, pageStatus: status });
};

/*
  The only pages kept from search engines: they are shown once the newsletter form is sent, so a
  searcher landing there would read about a subscription never made. They say "noindex" and are not
  in the sitemap. The page with the form, /subscribe/, is there to be found.
*/
const hiddenPages = ['/subscribe/confirm/', '/subscribe/thanks/'];

test.describe('search engines and link previews', () => {
  // Every page of the site, read once before the tests here, which run one after another in
  // one worker: the pages as served (scripts off), without pictures, fonts or styles, which no tag
  // needs.
  test.describe.configure({ mode: 'default' });
  let pages: PageTags[] = [];
  test.beforeAll(async ({ browser }, testInfo) => {
    test.setTimeout(180_000);
    // Afresh, should the reading ever run again.
    pages = [];
    const baseURL = testInfo.project.use.baseURL || '';
    const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
    const site = new URL(baseURL).origin;
    await context.route('**/*', (route) => {
      const request = route.request();
      const isPage = request.resourceType() === 'document' && new URL(request.url()).origin === site;
      return isPage ? route.continue() : route.fulfill({ status: 204 });
    });
    const page = await context.newPage();
    for (const path of await allPagePaths(context.request)) {
      pages.push(await readTags(page, path));
    }
    await context.close();
  });
  test.afterAll(() => {
    pages = [];
  });

  test('find every page there, in English, under its canonical address, titled and described', anySize, () => {
    expect(pages.length).toBeGreaterThan(50);
    const problems = pages.flatMap((tags: PageTags): string[] => [
      tags.status === 200 ? '' : `${tags.path}: status ${tags.status}`,
      tags.lang === 'en' ? '' : `${tags.path}: lang "${tags.lang}"`,
      tags.canonical === `${productionURL}${tags.path}` ? '' : `${tags.path}: canonical "${tags.canonical}"`,
      tags.title.trim() ? '' : `${tags.path}: no title`,
      tags.description.trim() ? '' : `${tags.path}: no description`,
      tags.mainHeadings === 1 ? '' : `${tags.path}: ${tags.mainHeadings} main headings`,
    ]).filter(Boolean);
    expect(problems).toEqual([]);
  });

  test('find every page but the hidden ones, which say "noindex" and are not in the sitemap', anySize, async ({ request }) => {
    const inSitemap = await sitemapPaths(request);
    const noindex = pages.filter((tags) => /noindex/i.test(tags.robots)).map((tags) => tags.path);
    const leftOut = pages.map((tags) => tags.path).filter((path) => !inSitemap.includes(path));
    expect(noindex.sort(), 'pages that say "noindex" (see hiddenPages)').toEqual([...hiddenPages].sort());
    expect(leftOut.sort(), 'pages left out of the sitemap (see hiddenPages)').toEqual([...hiddenPages].sort());
  });

  test('give each page its own title and description', anySize, () => {
    // The pages that share one, in groups.
    const sharing = (key: 'title' | 'description'): string[][] => {
      const groups = new Map<string, string[]>();
      pages.forEach((tags) => groups.set(tags[key], [...(groups.get(tags[key]) || []), tags.path]));
      return [...groups.values()].filter((paths) => paths.length > 1).map((paths) => paths.sort());
    };
    expect(sharing('title'), 'pages with the same title').toEqual([]);
    expect(sharing('description'), 'pages with the same description').toEqual([]);
  });

  test('preview every page with its title, description, address and picture', anySize, () => {
    // A post or a project is previewed with its own picture, not the site's (the home page's).
    const sitePicture = pages.find((tags) => tags.path === '/')?.og['og:image'];
    expect(sitePicture, 'the home page\'s picture').toBeTruthy();
    const hasOwnPicture = (path: string): boolean => /^\/(blog\/\d{4}|projects)\/[^/]+\/$/.test(path);
    const problems = pages.flatMap((tags: PageTags): string[] => [
      !hasOwnPicture(tags.path) || tags.og['og:image'] !== sitePicture ? '' : `${tags.path}: the site's picture, not its own`,
      tags.og['og:title'] ? '' : `${tags.path}: no og:title`,
      tags.og['og:description'] ? '' : `${tags.path}: no og:description`,
      tags.og['og:url'] === tags.canonical ? '' : `${tags.path}: og:url "${tags.og['og:url']}"`,
      /^https:\/\//.test(tags.og['og:image'] || '') ? '' : `${tags.path}: og:image "${tags.og['og:image']}"`,
      tags.og['og:type'] ? '' : `${tags.path}: no og:type`,
      tags.twitterCard ? '' : `${tags.path}: no twitter:card`,
    ]).filter(Boolean);
    expect(problems).toEqual([]);
  });

  test('read the structured data (JSON-LD) of every page that has it', anySize, () => {
    const readData = (tags: PageTags): string[] => tags.structuredData.flatMap((json): string[] => {
      try {
        const data = JSON.parse(json);
        return data['@context'] ? [] : [`${tags.path}: structured data without @context`];
      } catch (error) {
        return [`${tags.path}: structured data that is not JSON: ${(error as Error).message}`];
      }
    });
    const problems = pages.flatMap(readData);
    expect(pages.some((tags) => tags.structuredData.length), 'pages with structured data').toBe(true);
    expect(problems).toEqual([]);
  });
});

test.describe('the sitemap, robots.txt and the RSS feed', () => {
  test('list each page once in the sitemap, at its full address', anySize, async ({ request }) => {
    const sitemapIndex = await (await request.get('/sitemap-index.xml')).text();
    const sitemaps = [...sitemapIndex.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url);
    expect(sitemaps.length).toBeGreaterThan(0);
    const urls = (await Promise.all(sitemaps.map(async (sitemap: string) => (
      (await request.get(new URL(sitemap).pathname)).text()
    )))).flatMap((xml: string) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url));
    expect(urls.filter((url: string) => !url.startsWith(`${productionURL}/`) || !url.endsWith('/'))).toEqual([]);
    expect(urls.filter((url: string, index: number) => urls.indexOf(url) !== index)).toEqual([]);
  });

  test('let search engines crawl the site', anySize, async ({ request }) => {
    const robots = await (await request.get('/robots.txt')).text();
    expect(robots).toMatch(/User-agent:\s*\*/i);
    expect(robots).not.toMatch(/^Disallow:\s*\/\s*$/im);
  });

  test('offer an RSS feed with every post\'s title, address, date and summary', anySize, async ({ request }) => {
    const response = await request.get('/rss.xml');
    expect(response.headers()['content-type']).toMatch(/xml/);
    const feed = await response.text();
    expect(feed).toMatch(/<channel>[\s\S]*<title>[\s\S]+<\/title>[\s\S]*<link>https:\/\/trekhleb\.dev\/?<\/link>/);
    const items = [...feed.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, item]) => item);
    expect(items.length).toBeGreaterThan(20);
    const field = (item: string, name: string): string => (
      item.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`))?.[1] || ''
    );
    const problems = items.flatMap((item: string, index: number): string[] => [
      field(item, 'title') ? '' : `item ${index + 1}: no title`,
      field(item, 'link').startsWith(`${productionURL}/blog/`) ? '' : `item ${index + 1}: link "${field(item, 'link')}"`,
      // The same id as ever (its address), so that readers' apps do not show it as new again.
      field(item, 'guid') === field(item, 'link') ? '' : `item ${index + 1}: guid "${field(item, 'guid')}"`,
      Number.isNaN(Date.parse(field(item, 'pubDate'))) ? `item ${index + 1}: pubDate "${field(item, 'pubDate')}"` : '',
      field(item, 'description') ? '' : `item ${index + 1}: no description`,
    ]).filter(Boolean);
    expect(problems).toEqual([]);
  });
});
