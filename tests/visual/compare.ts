import type { Page } from '@playwright/test';

import { knownPaths } from '../e2e/site';

// The pages compared: every page that must keep working (tests/e2e/known-urls.txt), and the 404.
export const pages: string[] = [...knownPaths.filter((known: string) => known.endsWith('/')), '/404/'];

// A page's name in the reference's file names: '/blog/2018/x/' → 'blog-2018-x' (Playwright keeps
// letters, digits and dashes in a file name).
export const fileName = (pagePath: string): string => (
  pagePath.replace(/^\/|\/$/g, '').replace(/\//g, '-') || 'home'
);

// What a page's head says, line by line: its language, title, every meta and link tag (but the
// ones that only load scripts, styles and fonts, or open connections early), in a stable order,
// and its structured data.
export const readHead = (page: Page): Promise<string[]> => page.evaluate(() => [
  `lang: ${document.documentElement.lang}`,
  `title: ${document.title}`,
  ...[...document.head.querySelectorAll('meta, link')]
    .filter((tag) => !/^(preload|modulepreload|stylesheet|prefetch|preconnect)$/.test(tag.getAttribute('rel') || ''))
    .map((tag) => `${tag.tagName.toLowerCase()} ${[...tag.attributes]
      .filter((attribute) => attribute.name !== 'data-react-helmet')
      .map((attribute) => `${attribute.name}="${attribute.value}"`).sort().join(' ')}`)
    .sort(),
  ...[...document.querySelectorAll('script[type="application/ld+json"]')]
    .map((script) => `structured data: ${script.textContent}`),
]);
