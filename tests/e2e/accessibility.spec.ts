import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

import {
  anySize, expect, open, test,
} from './fixtures';
import { sitemapPaths } from './site';

/*
  Every page of the sitemap scanned by axe, the accessibility checker browsers' dev tools use, for
  the WCAG 2.1 A and AA rules. It only gets better: the issues below were on the site when the scan
  was added, each with how many elements it has. Any other issue fails, and so does a listed one
  with more elements (a new one of its kind), fewer (to lower the number) or none (to take it off).
*/
const knownIssues: Record<string, Record<string, number>> = {
  // Small grey text on white.
  'color-contrast': {
    '/projects/': 1,
    '/blog/2021/binary-floating-point/': 16,
    '/blog/2021/content-aware-image-resizing-in-javascript/': 6,
    '/blog/2023/observations/': 92,
  },
  // An embedded <iframe> without a title.
  'frame-title': { '/blog/2018/aggregatus-service-is-live/': 1 },
};

type Violations = Awaited<ReturnType<AxeBuilder['analyze']>>['violations'];

/*
  Scans the page against the rules: soft-fails on any issue not in `known` for `where`, and
  records how many elements each issue has in `found` ("<rule> <where>": count).
*/
const scan = async (
  page: Page,
  where: string,
  known: Record<string, Record<string, number>>,
  found: Record<string, number>,
): Promise<void> => {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  violations.forEach((violation: Violations[number]) => {
    Object.assign(found, { [`${violation.id} ${where}`]: violation.nodes.length });
  });
  const issues = violations
    .filter((violation: Violations[number]) => known[violation.id]?.[where] === undefined)
    .map((violation: Violations[number]) => `${violation.impact}: ${violation.help} (${violation.id}), ${violation.nodes.length} × e.g. ${violation.nodes[0]?.target.join(' ')}`);
  expect.soft(issues, `${where}: new accessibility issues: fix them, or list each under its rule in the known issues ('${where}': its count)`).toEqual([]);
};

// The known issues of the places scanned, with how many elements each has, as listed and as found.
const knownAndFound = (
  known: Record<string, Record<string, number>>,
  found: Record<string, number>,
  scanned: string[],
): { listed: Record<string, number>, seen: Record<string, number> } => {
  const listed = Object.fromEntries(Object.entries(known).flatMap(([rule, places]) => (
    Object.entries(places)
      .filter(([where]) => scanned.includes(where))
      .map(([where, count]) => [`${rule} ${where}`, count])
  )));
  const seen = Object.fromEntries(Object.keys(listed).map((key: string) => [key, found[key] || 0]));
  return { listed, seen };
};

const parts = 4;

Array.from({ length: parts }, (_, index: number) => index + 1).forEach((part: number) => {
  test(`every page of the sitemap has no new accessibility issue, part ${part} of ${parts}`, anySize, async ({ page, request }) => {
    const paths = (await sitemapPaths(request))
      .filter((path: string, index: number) => index % parts === part - 1);
    expect(paths.length, 'pages in this part').toBeGreaterThan(0);
    test.setTimeout(30_000 + paths.length * 10_000);
    const found: Record<string, number> = {};
    for (const path of paths) {
      await open(page, path);
      await scan(page, path, knownIssues, found);
    }
    const { listed, seen } = knownAndFound(knownIssues, found, paths);
    expect(seen, 'the known issues, by how many elements each has: update knownIssues').toEqual(listed);
  });
});

/*
  On a phone, the layout is another one and code blocks are wider than the screen: one page of each
  kind, and the picture viewer open, against the same rules. The issues here were on the site when
  the scan was added, with how many elements each has: as above, any change fails.
*/
const phonePages = [
  '/', '/projects/', '/projects/javascript-algorithms/', '/blog/', '/blog/2021/self-parking-car-evolution/',
  '/publications/',
];
const viewer = 'the picture viewer';
const knownIssuesOnPhone: Record<string, Record<string, number>> = {
  // The same as on a desktop (above).
  'color-contrast': { '/projects/': 1 },
};

test('the main kinds of page, and the picture viewer, have no new accessibility issue on a phone', async ({ page, isMobile, browserName }) => {
  test.skip(!isMobile || browserName !== 'chromium', 'once, on the Android phone');
  test.setTimeout(30_000 + phonePages.length * 10_000);
  const found: Record<string, number> = {};
  for (const path of phonePages) {
    await open(page, path);
    await scan(page, path, knownIssuesOnPhone, found);
  }
  await open(page, '/projects/javascript-algorithms/');
  await page.getByRole('link', { name: 'Open the screenshot' }).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  // Once its controls have faded in (an animation that never ends, if any, aside).
  await page.waitForFunction(() => document.getAnimations().every((animation: Animation) => (
    animation.playState !== 'running' || animation.effect?.getTiming().iterations === Infinity
  )));
  await scan(page, viewer, knownIssuesOnPhone, found);
  const { listed, seen } = knownAndFound(knownIssuesOnPhone, found, [...phonePages, viewer]);
  expect(seen, 'the known issues, by how many elements each has: update knownIssuesOnPhone').toEqual(listed);
});

// A page in the lists above that is not scanned (a typo, a page gone) would hide nothing and say
// nothing: every one must be.
test('lists only pages it scans among the known issues', anySize, async ({ request }) => {
  const paths = await sitemapPaths(request);
  const places = (known: Record<string, Record<string, number>>): string[] => (
    Object.values(known).flatMap((pages) => Object.keys(pages))
  );
  expect(places(knownIssues).filter((path) => !paths.includes(path)), 'in knownIssues, not in the sitemap').toEqual([]);
  expect(places(knownIssuesOnPhone).filter((where) => ![...phonePages, viewer].includes(where)), 'in knownIssuesOnPhone, not scanned on the phone').toEqual([]);
});
