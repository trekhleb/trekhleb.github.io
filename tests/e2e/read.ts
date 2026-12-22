import type { Locator, Page } from '@playwright/test';

import { expect, open } from './fixtures';

/*
  Reading a page the way a visitor reads it: by its headings, the numbers and dates it shows and
  the names of its controls. A date comes from its <time> element's machine-readable datetime
  ('2018-12-26', '2019-01', '2022'), so a change in how dates are written leaves the tests alone.
*/

// A number as the site shows it: '221', '24.9K', '257.9K'.
export const parseNumber = (text: string): number => {
  const match = text.trim().match(/^([\d.,]+)\s*(K?)\+?$/i);
  if (!match) {
    throw new Error(`not a number: "${text}"`);
  }
  return Number(match[1].replace(/,/g, '')) * (match[2] ? 1000 : 1);
};

// The count shown next to a heading: "Projects 28", "Achievements 25".
export const countNextTo = async (container: Locator, heading: string): Promise<number> => {
  const text = await container.innerText();
  const match = text.match(new RegExp(`(?:^|\\n)${heading}\\s+(\\d+)`));
  if (!match) {
    throw new Error(`no count next to "${heading}"`);
  }
  return Number(match[1]);
};

// A date as a key that sorts as text, a year or a month counting as its end: '2018' comes after
// '2018-12-26', the way the site sorts a year's ranking after what happened in that year.
export const dateKey = (date: string): string => `${date}-99-99`.slice(0, 10);

// The same key, turned around: sorts the latest first.
export const latestFirst = (key: string): string => key.replace(/\d/g, (digit) => `${9 - Number(digit)}`);

/*
  The items shown out of place in a list that should go up (or down) by a key: each one shown
  after an item it should come before. Empty when the list is in order; ties may come in any order.
*/
export const outOfOrder = <T>(
  items: T[],
  key: (item: T) => string | number,
  direction: 'up' | 'down',
  name: (item: T) => string,
): string[] => items.flatMap((item: T, index: number): string[] => {
    if (index === 0) {
      return [];
    }
    const before = key(items[index - 1]);
    const now = key(item);
    const wrong = direction === 'down' ? before < now : before > now;
    return wrong ? [`"${name(item)}" (${now}) after "${name(items[index - 1])}" (${before})`] : [];
  });

// The names shown twice, and those of `all` not shown: empty when each of them is shown once.
export const notOnce = (shown: string[], all: string[]): string[] => [
  ...shown.filter((name: string, index: number) => shown.indexOf(name) !== index)
    .map((name: string) => `"${name}" shown twice`),
  ...all.filter((name: string) => !shown.includes(name)).map((name: string) => `"${name}" left out`),
];

export type ProjectCard = {
  name: string,
  // When the project started.
  date: string,
  stars: number,
  achievements: number,
  // Where the card's links go (its repository among them).
  links: string[],
};

// The project cards on the projects page, in the order shown.
export const readProjectCards = async (page: Page): Promise<ProjectCard[]> => {
  const cards = await page.locator('main').evaluate((main: HTMLElement) => (
    [...main.querySelectorAll('h2')].map((heading: HTMLElement) => {
      // The card: the largest part of the page around the heading that has no other card's
      // heading in it (so a card without a date reads as one, not as its neighbour).
      let card: HTMLElement = heading;
      while (card.parentElement && card.parentElement.querySelectorAll('h2').length === 1) {
        card = card.parentElement;
      }
      const links = [...card.querySelectorAll('a')];
      const stars = links.map((link: HTMLAnchorElement) => link.innerText.trim())
        .find((linkText: string) => /^[\d.]+K?$/.test(linkText));
      return {
        name: heading.innerText.trim(),
        date: card.querySelector('time')?.getAttribute('datetime') || '',
        stars: stars || '0',
        achievements: card.innerText.match(/\nAchievements\s+(\d+)/)?.[1] || '0',
        links: links.map((link: HTMLAnchorElement) => link.href),
      };
    })
  ));
  return cards.map((card) => ({
    ...card,
    stars: parseNumber(card.stars),
    achievements: Number(card.achievements),
  }));
};

/*
  The project cards out of place for a sort (by `key`, highest first), and any project the page
  shows twice or leaves out: empty when it shows every project once, in that order. The footnote
  ("277 achievements across 20 of 28 projects") counts the projects in the data, not the cards.
*/
export const projectsOutOfPlace = async (
  page: Page,
  key: (card: ProjectCard) => string | number,
): Promise<string[]> => {
  const cards = await readProjectCards(page);
  const footnote = (await page.locator('main').innerText()).match(/across \d+ of (\d+) projects?/);
  const total = Number(footnote?.[1]);
  return [
    ...outOfOrder(cards, key, 'down', (card: ProjectCard) => card.name),
    ...notOnce(cards.map((card: ProjectCard) => card.name), []),
    ...(cards.length === total ? [] : [`${cards.length} cards shown, of ${total} projects`]),
  ];
};

export type AchievementCard = {
  // The card's anchor: /projects/<project>/#<id>.
  id: string,
  title: string,
  // Empty for a card without a date.
  date: string,
  // How the work is used, for a card that shows it: 'Research', 'Teaching', 'Public body' or
  // 'Product'; with `ended` for a product that no longer runs the code ("Product until …").
  use?: { kind: string, ended: boolean, countries: string[] },
};

const useKinds = ['Research', 'Teaching', 'Public body', 'Product'];

// The achievement cards on a project page, in the order shown.
export const readAchievementCards = async (page: Page): Promise<AchievementCard[]> => (
  page.getByRole('region', { name: 'Achievements' }).evaluate((region: HTMLElement, kinds: string[]) => {
    // Text as it is read out, without the decoration hidden from screen readers.
    const spoken = (element: Element): string => [...element.childNodes]
      .map((node: Node): string => {
        if (node.nodeType === Node.TEXT_NODE) {
          return node.textContent || '';
        }
        const child = node as Element;
        return child.getAttribute?.('aria-hidden') === 'true' ? '' : spoken(child);
      })
      .join('');
    // "Product", or "Product until 2023" (with or without space between, as the markup has it).
    const kindPattern = new RegExp(`^(${kinds.join('|')})(\\s*until .+)?$`);
    // The cards are the parts of the section with an anchor (an id like 'hacker-news-2018').
    const cards = [...region.querySelectorAll('[id]')]
      .filter((element: Element) => /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(element.id))
      .filter((element: Element) => !element.matches('h1, h2, h3'));
    return cards.map((card: Element) => {
      // The kind's own label: the innermost element that reads just the kind.
      const kindLabels = [...card.querySelectorAll('*')]
        .filter((element: Element) => kindPattern.test((element.textContent || '').trim()));
      const label = kindLabels.find((element: Element) => (
        !kindLabels.some((other: Element) => other !== element && element.contains(other))
      ));
      const kindText = (label?.textContent || '').trim();
      const ownTime = [...card.querySelectorAll('time')].find((time: Element) => !label?.contains(time));
      const titleLink = [...card.querySelectorAll('a')]
        .find((link: HTMLAnchorElement) => link.innerText.trim().length > 0);
      let use;
      if (label) {
        // The row reads "Nov 16, 2026, Research, India, Australia": the countries, if any, are
        // what follows the kind.
        const countries = label.parentElement?.nextElementSibling;
        use = {
          kind: kindText.match(kindPattern)?.[1] || '',
          ended: /until/.test(kindText),
          countries: (countries ? spoken(countries) : '').split(',')
            .map((country: string) => country.trim()).filter(Boolean),
        };
      }
      return {
        id: card.id,
        title: titleLink?.innerText.trim() || '',
        date: ownTime?.getAttribute('datetime') || '',
        use,
      };
    });
  }, useKinds)
);

// Whether the page has stood still for a quarter of a second: a smooth scroll has landed. Poll it:
// `await expect.poll(() => scrollLanded(page)).toBe(true)`.
export const scrollLanded = (page: Page): Promise<boolean> => page.evaluate(() => (
  new Promise<boolean>((resolve) => {
    const start = window.scrollY;
    setTimeout(() => resolve(window.scrollY === start), 250);
  })
));

// Once the page's animations are over (any that never ends aside): the picture viewer, once its
// opening has landed and its controls have faded in, takes gestures and clicks.
export const animationsDone = (page: Page): Promise<unknown> => page.waitForFunction(() => (
  document.getAnimations().every((animation: Animation) => (
    animation.playState !== 'running' || animation.effect?.getTiming().iterations === Infinity
  ))
));

/*
  Checks that a part of the page the page scrolled to (an anchor's target) sits just below the
  sticky header: under its bottom edge (65px from the top of the window on a desktop, 57px on a
  phone) and no more than 160px from the top (lower only near the end of a page, which scrolls no
  further). After the scroll has landed (scrollLanded).
*/
export const expectJustBelowHeader = async (target: Locator): Promise<void> => {
  const top = (await target.boundingBox())?.y ?? -1;
  const header = await target.page().getByRole('banner').first().boundingBox();
  const headerBottom = Math.floor((header?.y ?? 0) + (header?.height ?? 0));
  expect(top, `below the sticky header (its bottom: ${headerBottom}px): px from the top`).toBeGreaterThanOrEqual(headerBottom);
  const atEnd = await target.page().evaluate(() => (
    window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1
  ));
  if (!atEnd) {
    expect(top, 'just below the sticky header: px from the top').toBeLessThanOrEqual(160);
  }
};

/*
  Records every value an attribute of an element takes from now on, for a state that changes and
  changes back faster than a check made after an action can see: returns a function that reads
  them, to poll (`await expect.poll(values).toEqual(['true', 'false'])`).
*/
let recordings = 0;
export const recordAttribute = async (
  element: Locator,
  attribute: string,
): Promise<() => Promise<string[]>> => {
  // Each recording keeps its own values, even of the same attribute in the same test.
  recordings += 1;
  const key = `recorded ${attribute} ${recordings}`;
  await element.evaluate((node: Element, [name, storeKey]: string[]) => {
    const values: string[] = [];
    Object.assign(window, { [storeKey]: values });
    new MutationObserver(() => values.push(node.getAttribute(name) || ''))
      .observe(node, { attributes: true, attributeFilter: [name] });
  }, [attribute, key]);
  return () => element.page().evaluate((storeKey: string) => (
    (window as unknown as Record<string, string[]>)[storeKey]
  ), key);
};

export type ListedPost = { title: string, path: string, date: string };

// The posts the blog lists, in its order. The list's dates have no machine-readable datetime yet,
// so they are read from what they say ("Jul 13, 2026").
export const readPosts = async (page: Page): Promise<ListedPost[]> => {
  await open(page, '/blog/');
  return page.getByRole('main').getByRole('article').evaluateAll((articles: Element[]) => articles.map((article) => {
    const link = article.querySelector('h2 a');
    const time = article.querySelector('time');
    const written = new Date(`${time?.textContent} UTC`);
    const readDate = Number.isNaN(written.getTime()) ? `unreadable: "${time?.textContent}"` : written.toISOString().slice(0, 10);
    return {
      title: (link?.textContent || '').trim(),
      path: link?.getAttribute('href') || '',
      date: time?.getAttribute('datetime') || readDate,
    };
  }));
};
