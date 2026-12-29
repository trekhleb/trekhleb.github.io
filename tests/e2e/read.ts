import type { Locator, Page } from '@playwright/test';

import { expect, open, reload } from './fixtures';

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

// Scrolls the page to a place.
export const scrollTo = async (page: Page, top: number): Promise<void> => {
  await page.evaluate((y: number) => window.scrollTo(0, y), top);
  await expect.poll(() => scrollLanded(page)).toBe(true);
};

// That the page is at a place, and stays there: something may still move it a moment later.
export const expectScrolledTo = async (page: Page, top: number): Promise<void> => {
  const offBy = (): Promise<number> => (
    page.evaluate((y: number) => Math.abs(window.scrollY - y), top)
  );
  await expect.poll(offBy, `px away from ${top}`).toBeLessThan(4);
  await expect.poll(() => scrollLanded(page)).toBe(true);
  expect(await offBy(), `px away from ${top}, a moment later`).toBeLessThan(4);
};

// Reloads the page, once the browser has written the reader's place down: Chrome takes a second.
// (In the page's own time: on a busy machine, all else that it does is as late.)
export const reloadInPlace = async (page: Page): Promise<void> => {
  await page.evaluate(() => new Promise((resolve) => { setTimeout(resolve, 1500); }));
  await reload(page);
};

// That a reload leaves the reader where they are, at two places well down the page.
export const expectPlaceKeptOnReload = async (page: Page): Promise<void> => {
  const end = await page.evaluate(() => (
    document.documentElement.scrollHeight - window.innerHeight
  ));
  for (const share of [0.7, 0.85]) {
    const top = Math.round(end * share);
    await scrollTo(page, top);
    await reloadInPlace(page);
    await expectScrolledTo(page, top);
  }
};

// That the item of a list which the reader is at stays there as the window gets narrower: Chrome
// and Firefox see to it (scroll anchoring), unless the page keeps them from it.
export const expectPlaceKeptOnResize = async (page: Page, items: Locator): Promise<void> => {
  const item = items.nth(Math.floor(await items.count() / 2));
  const top = (): Promise<number> => item.evaluate((element: Element) => (
    Math.round(element.getBoundingClientRect().top)
  ));
  await scrollTo(page, await page.evaluate(() => window.scrollY) + await top() - 100);
  const before = await top();
  await page.setViewportSize({ width: 1040, height: 800 });
  await expect.poll(() => scrollLanded(page)).toBe(true);
  expect(Math.abs(await top() - before), 'px it moved on the screen').toBeLessThan(40);
};

/*
  Records the lists that the page shows from now on, by their headings, for one that shows too
  briefly for a check made after an action to see: returns a function that reads them, each once.
*/
export const recordLists = async (page: Page): Promise<() => Promise<string[]>> => {
  await page.getByRole('main').evaluate((main: Element) => {
    const lists = new Set<string>();
    const record = (): void => {
      lists.add([...main.querySelectorAll('h2')].map((heading) => heading.textContent).join(', '));
    };
    record();
    new MutationObserver(record).observe(main, { childList: true, subtree: true });
    Object.assign(window, { recordedLists: lists });
  });
  return () => page.evaluate(() => (
    [...(window as unknown as { recordedLists: Set<string> }).recordedLists]
  ));
};

// The pages' data loaded for an address with ?params, from now on: none should be, as a page's data
// is the same for all of them.
export const recordParamsLoaded = (page: Page): string[] => {
  const loaded: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/page-data.json?')) {
      loaded.push(request.url());
    }
  });
  return loaded;
};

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

/*
  The experience page draws its entries in a way a visitor sees but no role names: a logo tile
  beside a name, the dates (and time spent) on a line of facts with dots between them. These
  readers follow that markup (its data-* marks), so the tests read what the page shows.
*/

// Each job of the experience page: its name, the dates under it ("Jun 2019 – Present"), and the
// time spent there, in words and as shown ("7 years 7 months", "7 yrs 7 mos").
export type JobDates = {
  name: string, dates: string, time: string | null, timeShown: string | null,
};
export const readJobDates = (page: Page): Promise<JobDates[]> => page.evaluate(() => (
  [...document.querySelectorAll('#work article')].map((job) => {
    const head = job.querySelector('h3');
    const line = head?.nextElementSibling;
    const time = line?.querySelector('[data-time-spent]');
    return {
      name: head?.textContent?.trim() || '',
      dates: line?.querySelector('time')?.textContent?.trim() || '',
      time: time?.getAttribute('data-time-spent') || null,
      timeShown: time?.querySelector('[aria-hidden="true"]')?.textContent?.trim() || null,
    };
  })
));

/*
  The page's lines of facts ("Jun 2019 – Present · 7 yrs 7 mos"), checked as drawn: no fact or
  word cut off, the dot between two facts of a line in view, and the dot before a fact that starts
  a line out of view (it hangs outside the line's box, which clips it; the facts of a title or a
  team go on after its years, in the box of its whole head). With how many lines there are and how
  many facts moved to a line of their own (the narrower the screen, the more).
*/
export type FactLines = { lines: number, wrapped: number, problems: string[] };
export const readFactLines = (page: Page): Promise<FactLines> => page.evaluate(() => {
  const problems: string[] = [];
  let lines = 0;
  let wrapped = 0;
  document.querySelectorAll('main [data-meta-line]').forEach((line) => {
    const head = line.closest('[data-entry-head]');
    // On screen before anything is measured (what is drawn at a place can be asked only there).
    line.scrollIntoView({ block: 'center' });
    const box = (head || line).getBoundingClientRect();
    if (!box.width) {
      return;
    }
    lines += 1;
    // (In a head, the first fact comes after the years.)
    let before: DOMRect | null = head?.querySelector('time')?.getBoundingClientRect() || null;
    [...line.children].forEach((fact, index) => {
      const where = `${line.closest('[id]')?.id || '?'}: "${fact.textContent?.replace(', ', '').trim()}"`;
      const dotElement = fact.querySelector('[data-meta-dot]');
      const dot = dotElement?.getBoundingClientRect();
      if (!dotElement || !dot) {
        problems.push(`${where}: no dot before it`);
        return;
      }
      if (fact.getBoundingClientRect().right > box.right + 1) {
        problems.push(`${where}: cut off on the right`);
      }
      // Its words, line by line (a long fact wraps), all inside the box that clips them.
      const parts: DOMRect[] = [];
      const words = document.createTreeWalker(fact, NodeFilter.SHOW_TEXT);
      for (let node = words.nextNode(); node; node = words.nextNode()) {
        if (!node.parentElement?.closest('.sr-only') && node.textContent?.trim()) {
          const range = document.createRange();
          range.selectNodeContents(node);
          const rects = [...range.getClientRects()].filter((part) => part.width);
          parts.push(...rects);
          if (rects.some((part) => part.left < box.left - 0.5 || part.right > box.right + 0.5)) {
            problems.push(`${where}: "${node.textContent.trim()}" cut off at a side`);
          }
        }
      }
      const startsLine = dot.left < box.left - 0.5;
      if (startsLine && index > 0) {
        wrapped += 1;
      }
      if (startsLine && dot.right > box.left + 0.5) {
        problems.push(`${where}: a dot shows at the start of a line`);
      }
      if (!startsLine && index === 0 && !head) {
        problems.push(`${where}: the first fact does not start its line`);
      }
      if (!startsLine && dot.right > box.right + 0.5) {
        problems.push(`${where}: its dot is cut off`);
      }
      // A dot in view is drawn (by the stylesheet's .meta-dot), between its two facts.
      if (!startsLine && !getComputedStyle(dotElement, '::before').content.includes('·')) {
        problems.push(`${where}: no dot drawn before it`);
      }
      if (!startsLine && parts[0] && parts[0].left < dot.right - 0.5) {
        problems.push(`${where}: its dot over its first word`);
      }
      if (!startsLine && before && Math.abs(before.top - dot.top) < dot.height / 2
        && before.right > dot.left + 0.5) {
        problems.push(`${where}: its dot over the fact before it`);
      }
      before = parts[parts.length - 1] || before;
      // In view or out of it as the browser sees it: is it the dot that is drawn at its place?
      const drawn = document.elementFromPoint(dot.left + dot.width / 2, dot.top + dot.height / 2);
      const inView = !!drawn && dotElement.contains(drawn);
      if (startsLine && inView) {
        problems.push(`${where}: a dot shows before the start of a line`);
      }
      if (!startsLine && !inView) {
        problems.push(`${where}: its dot is hidden`);
      }
    });
  });
  return { lines, wrapped, problems };
});

export type Box = {
  left: number, right: number, top: number, bottom: number, width: number, height: number,
};

// Where parts of the page are on the screen.
export const boxesOf = (...parts: Locator[]): Promise<Box[]> => Promise.all(
  parts.map((part: Locator) => part.evaluate((element: Element): Box => {
    const {
      left, right, top, bottom, width, height,
    } = element.getBoundingClientRect();
    return {
      left, right, top, bottom, width, height,
    };
  })),
);

// How much wider than the screen the page is (px): it scrolls sideways when that is above 0.
export const sidewaysScroll = (page: Page): Promise<number> => page.evaluate(() => (
  document.documentElement.scrollWidth - document.documentElement.clientWidth
));

// The heads of the titles held and of the teams: the name and its years, where their text is
// drawn (the first line of a name that wraps), and the line they stand on.
export type EntryHeadBoxes = {
  name: string, years: string | null, nameLine: Box, yearsBox: Box | null, line: Box,
};
export const readEntryHeads = (page: Page): Promise<EntryHeadBoxes[]> => page.evaluate(() => {
  const plain = ({
    left, right, top, bottom, width, height,
  }: DOMRect): Box => ({
    left, right, top, bottom, width, height,
  });
  return [...document.querySelectorAll('main [data-entry-head]')].map((head) => {
    const name = head.firstElementChild as Element;
    const range = document.createRange();
    range.selectNodeContents(name.firstElementChild || name);
    // (A line may be drawn in several pieces of text: it ends where the last of them does.)
    const pieces = [...range.getClientRects()].filter((piece) => piece.width);
    const firstLine = pieces.filter((piece) => piece.top < pieces[0].bottom);
    const right = Math.max(...firstLine.map((piece) => piece.right));
    const years = head.querySelector('time');
    return {
      name: name.textContent?.trim() || '',
      years: years?.textContent?.trim() || null,
      nameLine: { ...plain(pieces[0]), right, width: right - pieces[0].left },
      yearsBox: years ? plain(years.getBoundingClientRect()) : null,
      line: plain(head.getBoundingClientRect()),
    };
  });
});

// Where each entry's parts are on the page: the logo tile, the name, the dates, the rest.
export type EntryBoxes = {
  name: string, tile: Box, heading: Box, dates: Box | null, body: Box | null,
};
export const readEntryBoxes = (page: Page): Promise<EntryBoxes[]> => page.evaluate(() => {
  const box = (element: Element | null | undefined): Box | null => {
    if (!element) {
      return null;
    }
    const {
      left, right, top, bottom, width, height,
    } = element.getBoundingClientRect();
    return {
      left, right, top, bottom, width, height,
    };
  };
  return [...document.querySelectorAll('main [data-org-logo]')].map((tile) => {
    const head = tile.nextElementSibling;
    const heading = head?.querySelector('h3');
    return {
      name: tile.getAttribute('data-org-logo') || '',
      tile: box(tile) as Box,
      heading: box(heading) as Box,
      dates: box(heading?.nextElementSibling),
      body: box(tile.parentElement?.nextElementSibling),
    };
  });
});
