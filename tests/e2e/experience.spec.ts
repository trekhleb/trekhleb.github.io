import type { Locator, Page } from '@playwright/test';
import {
  anySize, expect, open, test,
} from './fixtures';
import {
  expectJustBelowHeader, readEntryBoxes, readEntryHeads, readFactLines, readJobDates, scrollLanded,
} from './read';
import { productionURL } from './site';

/*
  The experience page: the jobs (with their teams), the education and the skills; the time spent
  in each job, read against the dates it shows; the layout of its entries at any width, the
  narrowest phones included; the ways in from the home page and the footer; and what it tells
  search engines.
*/

const path = '/experience/';

type Month = { year: number, month?: number };
const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// A date as the page writes it ("Jun 2019", "2015"), or the present ("Present").
const readMonth = (text: string): Month | 'present' => {
  if (text === 'Present') {
    return 'present';
  }
  const match = /^(?:([A-Z][a-z]{2}) )?(\d{4})$/.exec(text);
  expect(match, `a date: "${text}"`).not.toBeNull();
  const month = match?.[1] ? monthNames.indexOf(match[1]) + 1 : undefined;
  return { year: Number(match?.[2]), month };
};

const readRange = (text: string): [Month | 'present', Month | 'present'] => {
  const [from, to] = text.split('–').map((part) => part.trim());
  return [readMonth(from), readMonth(to ?? from)];
};

// A month as a number to compare (a year alone as its January; the present as the latest).
const order = (date: Month | 'present'): number => (
  date === 'present' ? Infinity : date.year * 12 + (date.month || 1)
);

/*
  The time spent from one month to another, as LinkedIn counts it: the first and the last month
  both counted. In words, as screen readers get it ("7 years 7 months").
*/
const timeBetween = (from: Month, to: Month): string => {
  const months = to.year * 12 + (to.month || 1) - (from.year * 12 + (from.month || 1)) + 1;
  const years = Math.floor(months / 12);
  return [
    years ? `${years} ${years === 1 ? 'year' : 'years'}` : '',
    months % 12 ? `${months % 12} ${months % 12 === 1 ? 'month' : 'months'}` : '',
  ].filter(Boolean).join(' ');
};

// "7 years 7 months" as the page shows it: "7 yrs 7 mos".
const shortTime = (long: string): string => long
  .replace(/\byears\b/, 'yrs').replace(/\byear\b/, 'yr')
  .replace(/\bmonths\b/, 'mos').replace(/\bmonth\b/, 'mo');

// This month and the one before, in UTC: a job held now runs to the month the site was built in,
// the day of the test or, at the turn of a month, the day before.
const recentMonths = (): Month[] => {
  const now = new Date();
  const before = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  return [now, before].map((date) => ({
    year: date.getUTCFullYear(), month: date.getUTCMonth() + 1,
  }));
};

const section = (page: Page, name: string): Locator => page.getByRole('region', { name, exact: true });
const jobs = (page: Page): Locator => section(page, 'Work').getByRole('article');
const titles = (job: Locator): Locator => job.getByRole('list', { name: /^Titles at / }).getByRole('listitem');

// The years in software, as the home page's introduction links them ("more than 19 years of
// experience"): the number the experience page counts too.
const homeYears = async (page: Page): Promise<number> => {
  await open(page, '/');
  const link = page.getByRole('main').getByRole('link', { name: /^more than \d+ years of experience$/ });
  return Number(/\d+/.exec(await link.textContent() || '')?.[0]);
};

// The title held now at the job held now, as its list of titles shows it.
const currentTitle = async (page: Page): Promise<string> => {
  const held = titles(jobs(page).first());
  const title = await held.count() === 1 ? held : held.filter({ hasText: '– Present' });
  return (await title.locator('[data-entry-head] > :first-child').textContent() || '').trim();
};

const loaded = (img: HTMLImageElement): boolean => img.complete && img.naturalWidth > 0;
const objectFit = (img: HTMLElement): string => getComputedStyle(img).objectFit;

const noSideScroll = (page: Page): Promise<boolean> => page.evaluate(() => (
  document.documentElement.scrollWidth <= window.innerWidth
));

/*
  Each logo beside its name, the dates under the name, and the rest where the screen has room for
  it: across the whole width on a phone, under the name from 640px up (a tablet), beside it, on one
  line with it, from 1024px up.
*/
const layOut = async ({ page }: { page: Page }): Promise<void> => {
  await open(page, path);
  const screen = page.viewportSize()?.width ?? 0;
  const entries = await readEntryBoxes(page);
  expect(entries.length, 'entries with a logo').toBeGreaterThan(0);
  const [first] = entries;
  for (const {
    name, tile, heading, dates, body,
  } of entries) {
    // Square tiles of one size, every name starting at one line, down the page.
    expect(Math.abs(tile.width - tile.height), `${name}: a square tile`).toBeLessThan(0.5);
    expect(Math.abs(tile.width - first.tile.width), `${name}: the size of the others`).toBeLessThan(0.5);
    expect(Math.abs(heading.left - first.heading.left), `${name}: its name in line with the others`).toBeLessThan(0.5);
    expect(heading.left - tile.right, `${name}: the name, beside the logo`).toBeGreaterThanOrEqual(8);
    if (!dates || !body) {
      throw new Error(`${name}: no dates, or nothing told`);
    }
    expect(dates.top, `${name}: the dates under the name`).toBeGreaterThanOrEqual(heading.bottom - 1);
    expect(dates.left, `${name}: the dates under the name`).toBeCloseTo(heading.left, 0);
    if (screen < 1024) {
      expect(body.left, `${name}: the rest in its place`).toBeCloseTo(screen < 640 ? tile.left : heading.left, 0);
      expect(body.top, `${name}: the rest under the logo`).toBeGreaterThanOrEqual(tile.bottom);
    } else {
      expect(body.left, `${name}: the rest beside the name and the dates`).toBeGreaterThan(Math.max(heading.right, dates.right));
      expect(Math.abs(body.top - heading.top), `${name}: on one line with the name`).toBeLessThan(1);
    }
  }
  expect(await noSideScroll(page), 'no scrolling sideways').toBe(true);
};

/*
  The years of every title and team on the first line of its name: at the end of the line on a
  phone, all in one column, and right after the name on wider screens.
*/
const expectYearsInPlace = async (page: Page): Promise<void> => {
  const phone = (page.viewportSize()?.width ?? 0) < 640;
  for (const {
    name, nameLine, yearsBox, line,
  } of await readEntryHeads(page)) {
    if (yearsBox) {
      expect(yearsBox.left, `${name}: its years after it`).toBeGreaterThan(nameLine.right);
      expect(yearsBox.top, `${name}: on its first line`).toBeLessThan(nameLine.bottom);
      if (phone) {
        expect(yearsBox.right, `${name}: its years at the end of the line`).toBeCloseTo(line.right, 0);
      } else {
        expect(yearsBox.left - nameLine.right, `${name}: its years right after it`).toBeLessThan(24);
      }
    }
  }
};

test.describe('the experience page', () => {
  test('shows the work, the education and the skills, in that order', async ({ page }) => {
    await open(page, path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Experience');
    await expect(page.getByRole('main').getByRole('heading', { level: 2 }))
      .toHaveText(['Work', 'Education', 'Skills']);
    await expect(jobs(page)).not.toHaveCount(0);
    await expect(section(page, 'Education').getByRole('listitem')).not.toHaveCount(0);
    await expect(section(page, 'Skills').getByRole('term')).not.toHaveCount(0);
    await expect(section(page, 'Skills').getByRole('definition')).not.toHaveCount(0);
    // Under the introduction, the highlights of the career when the data has some (each a line,
    // none empty).
    const highlights = page.getByRole('main').getByRole('list', { name: 'Career highlights' });
    for (const highlight of await highlights.getByRole('listitem').all()) {
      await expect(highlight).toHaveText(/\w/);
    }
    // Every job tells what was done there (its own points, its teams', or a page of the site).
    for (const job of await jobs(page).all()) {
      await expect(job.locator('p, ul:not([aria-label]) > li, a[href^="/projects/"]').first()).toBeVisible();
    }
  });

  test('lists the jobs newest first, the one held now "to the present", with the titles held', async ({ page }) => {
    await open(page, path);
    const dated = await readJobDates(page);
    const starts = dated.map(({ dates }) => order(readRange(dates)[0]));
    expect(starts, 'newest first').toEqual([...starts].sort((a, b) => b - a));
    // One job held now, at most, and the first.
    const now = dated.filter(({ dates }) => dates.endsWith('– Present')).map(({ name }) => name);
    expect(now.length, 'jobs "to the present"').toBeLessThanOrEqual(1);
    if (now.length) {
      expect(now).toEqual([dated[0].name]);
    }
    for (const job of await jobs(page).all()) {
      const name = await job.getByRole('heading', { level: 3 }).textContent();
      const held = titles(job);
      await expect(held, `${name}: a title at least`).not.toHaveCount(0);
      // With several titles, each has its dates; one title is held throughout (the job's dates).
      const several = await held.count() > 1;
      for (const title of await held.all()) {
        await expect(title.locator('time'), `${name}: a title's dates`).toHaveCount(several ? 1 : 0);
      }
    }
  });

  test('dates a job\'s teams, newest first, the team of now "to the present"', async ({ page }) => {
    await open(page, path);
    // The lists of teams in the jobs (ordered lists inside an entry), each named for its company.
    const drawn = await section(page, 'Work').locator('article ol').count();
    test.skip(drawn === 0, 'no job lists its teams');
    const lists = section(page, 'Work').getByRole('list', { name: /^Teams at / });
    await expect(lists, 'every list of teams named').toHaveCount(drawn);
    const teams = lists.locator(':scope > li');
    const dates = await teams.locator(':scope > [data-entry-head] time').allTextContents();
    expect(dates.length, 'every team dated').toBe(await teams.count());
    expect(dates.filter((text) => !/^\d{4} – (\d{4}|Present)$/.test(text)), 'a range of years, to its end or to the present').toEqual([]);
    for (const list of await lists.all()) {
      const starts = (await list.locator(':scope > li > [data-entry-head] time').allTextContents())
        .map((text) => order(readRange(text)[0]));
      expect(starts, 'newest first').toEqual([...starts].sort((a, b) => b - a));
    }
    const now = dates.filter((text) => text.endsWith('– Present'));
    expect(now.length, 'one team "to the present", at most').toBeLessThanOrEqual(1);
    if (now.length) {
      // The team of now is the first of the job held now.
      const first = jobs(page).first().getByRole('list', { name: /^Teams at / }).locator(':scope > li')
        .first();
      await expect(first.locator(':scope > [data-entry-head] time')).toHaveText(/– Present$/);
    }
  });

  test('puts the years of each title and team on its name\'s line, in one column on a phone', async ({ page }) => {
    await open(page, path);
    const dated = (await readEntryHeads(page)).filter(({ years }) => years);
    test.skip(dated.length === 0, 'no title or team with years of its own');
    for (const { name, years } of dated) {
      expect(years, `${name}: by the year`).toMatch(/^\d{4} – (\d{4}|Present)$/);
    }
    await expectYearsInPlace(page);
  });

  test('tells the time spent in each job, as its dates and LinkedIn count it', async ({ page }) => {
    await open(page, path);
    const dated = await readJobDates(page);
    expect(dated.length, 'jobs on the page').toBeGreaterThan(0);
    for (const {
      name, dates, time, timeShown,
    } of dated) {
      const [from, to] = readRange(dates);
      expect(from, `${name}: starts at a date`).not.toBe('present');
      const ends = to === 'present' ? recentMonths() : [to];
      if ((from as Month).month && ends.every((end) => end.month)) {
        // Months known at both ends: LinkedIn's count, exactly.
        expect(ends.map((end) => timeBetween(from as Month, end)), `${name} (${dates}): the time spent`).toContain(time);
      } else {
        // A year alone: whole years, within one of the years between (the rounding is the unit
        // tests' to pin down).
        const years = Number(/^(\d+) years?$/.exec(time || '')?.[1]);
        const between = ends[0].year - (from as Month).year;
        expect(years, `${name} (${dates}): whole years`).toBeGreaterThanOrEqual(Math.max(1, between - 1));
        expect(years, `${name} (${dates}): whole years`).toBeLessThanOrEqual(between + 1);
      }
      expect(timeShown, `${name}: the time spent, short`).toBe(shortTime(time || ''));
    }
    // The schools are dated, not timed.
    await expect(section(page, 'Education').locator('[data-time-spent]')).toHaveCount(0);
  });

  test('counts the time spent and the years up to the build, whatever the visitor\'s clock says', async ({ page, request }) => {
    // As built: the pages as served, before any script runs.
    const servedPage = await (await request.get(path)).text();
    const servedTime = /data-time-spent="([^"]+)"/.exec(servedPage)?.[1] || '';
    expect(servedTime, 'the first job\'s time, as served').toBeTruthy();
    const servedHome = await (await request.get('/')).text();
    const servedYears = /more than (?:<!-- -->)?(\d+)(?:<!-- -->)? years of experience/.exec(servedHome)?.[1];
    expect(servedYears, 'the years, as served').toBeTruthy();
    // A visitor more than a year on, before the next build: both pages start up without a
    // mismatch between the page as built and as drawn (which the error check would catch).
    await page.clock.setFixedTime(new Date(Date.now() + 400 * 24 * 60 * 60 * 1000));
    await open(page, path);
    await expect(jobs(page).first().locator('[data-time-spent]')).toHaveAttribute('data-time-spent', servedTime);
    await open(page, '/');
    await expect(page.getByRole('main').getByRole('link', { name: /years of experience$/ }))
      .toHaveText(`more than ${servedYears} years of experience`);
  });

  test('bolds what its texts mark bold, and shows no markers or placeholders', anySize, async ({ page }) => {
    await open(page, path);
    expect(await page.getByRole('main').textContent()).not.toContain('**');
    expect(await page.getByRole('main').textContent()).not.toMatch(/\{(years|stars:[^}]*)\}/);
    await expect(page.getByRole('main').locator('p strong').first()).toBeVisible();
    // No markers in what search engines get either.
    const head = await page.evaluate(() => [
      document.title,
      document.querySelector('meta[name="description"]')?.getAttribute('content') || '',
      ...[...document.querySelectorAll('script[type="application/ld+json"]')].map((tag) => tag.textContent || ''),
    ].join('\n'));
    expect(head).not.toContain('**');
    expect(head).not.toMatch(/\{(years|stars:[^}]*)\}/);
  });

  test('lays the lines of facts out whole, a dot between two facts and none starting a line', async ({ page }) => {
    await open(page, path);
    const { lines, problems } = await readFactLines(page);
    expect(lines, 'lines of facts on the page').toBeGreaterThan(0);
    expect(problems).toEqual([]);
    expect(await noSideScroll(page), 'no scrolling sideways').toBe(true);
  });

  test('puts each logo beside its name, the dates under the name, and the rest where the screen has room for it', layOut);

  test('takes the site\'s whole column, its texts in lines short enough to read', anySize, async ({ page }) => {
    await open(page, path);
    const widths = (selector: string): Promise<number[]> => page.getByRole('main').locator(selector)
      .evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().width));
    const [column] = await widths('#work');
    expect(column, 'the column, on a 1280px screen').toBeGreaterThan(1000);
    for (const id of ['education', 'skills']) {
      expect((await widths(`#${id}`))[0], `#${id}, as wide as the work`).toBeCloseTo(column, 0);
    }
    // The introduction no wider than the home page's (672px), what was done no wider than 720px.
    expect(Math.max(...await widths('h1 ~ div:has(> p)')), 'the introduction').toBeLessThanOrEqual(672);
    expect(Math.max(...await widths('article p, article li, dd')), 'the rest').toBeLessThanOrEqual(720);
  });

  test('keeps its layout with more to tell: longer names, longer texts and lists of points', async ({ page }) => {
    await open(page, path);
    // As the page would be with more data: every name and text grown, every single point a list.
    await page.getByRole('main').evaluate((main) => {
      const more = ' More is told here, enough of it to run past the end of the line on any screen, twice on most of them, and to show where the next line starts.';
      main.querySelectorAll('h3, h4, [data-entry-head] > :first-child > span').forEach((name) => name.append(' and a much longer name'));
      main.querySelectorAll('h1 ~ div > p, dd').forEach((text) => text.append(more));
      main.querySelectorAll('article p').forEach((point) => {
        const list = document.createElement('ul');
        list.className = point.className;
        for (let count = 0; count < 4; count += 1) {
          const item = document.createElement('li');
          item.append(point.textContent || '', more);
          list.append(item);
        }
        point.replaceWith(list);
      });
    });
    expect((await readFactLines(page)).problems).toEqual([]);
    await expectYearsInPlace(page);
    const { left, right } = await page.locator('#work').evaluate((column) => column.getBoundingClientRect());
    for (const {
      name, tile, heading, body,
    } of await readEntryBoxes(page)) {
      expect(heading.left - tile.right, `${name}: the name, beside the logo`).toBeGreaterThanOrEqual(8);
      expect(tile.width, `${name}: the logo not squeezed`).toBeGreaterThanOrEqual(44);
      expect(tile.left, `${name}: within the column`).toBeGreaterThanOrEqual(left - 0.5);
      expect(Math.max(heading.right, body?.right ?? 0), `${name}: within the column`).toBeLessThanOrEqual(right + 0.5);
    }
    expect(await noSideScroll(page), 'no scrolling sideways').toBe(true);
  });

  test('sets what was done apart from several titles, so that it is not read as the last one\'s', async ({ page }) => {
    await open(page, path);
    // The space between the titles, and from the last of them to what was done, at each job with
    // several titles and no teams (which have heads of their own).
    const spaces = await jobs(page).evaluateAll((articles) => articles
      .filter((article) => !article.querySelector('ol'))
      .map((article) => {
        const list = article.querySelector('ul[aria-label^="Titles at "]');
        const held = [...(list?.children || [])].map((title) => title.getBoundingClientRect());
        const done = list?.nextElementSibling?.getBoundingClientRect();
        return held.length > 1 && done ? {
          name: article.querySelector('h3')?.textContent || '',
          titles: held[1].top - held[0].bottom,
          done: done.top - held[held.length - 1].bottom,
        } : null;
      })
      .filter(Boolean) as { name: string, titles: number, done: number }[]);
    test.skip(spaces.length === 0, 'no job with several titles and no teams');
    for (const { name, titles: between, done } of spaces) {
      expect(done, `${name}: what was done, apart from the titles`).toBeGreaterThanOrEqual(between * 2);
    }
  });

  test('keeps the company in view beside a list longer than the screen', async ({ page }) => {
    test.skip((page.viewportSize()?.width ?? 0) < 1024, 'the list is under the company there');
    await open(page, path);
    const job = jobs(page).first();
    const tile = job.locator('[data-org-logo]');
    // As long as it would be with many more points; then scrolled halfway through it.
    await tile.evaluate((element) => {
      const list = element.parentElement?.nextElementSibling as HTMLElement;
      list.style.paddingBottom = '3000px';
      window.scrollTo(0, list.getBoundingClientRect().top + window.scrollY + 1500);
    });
    const header = await page.getByRole('banner').boundingBox();
    const under = (header?.y ?? 0) + (header?.height ?? 0);
    await expect.poll(async () => (await tile.boundingBox())?.y ?? -1, 'under the header').toBeGreaterThanOrEqual(under);
    expect((await tile.boundingBox())?.y ?? Infinity, 'near the top of the screen').toBeLessThan(under + 60);
  });

  test('shows every logo whole in its tile, at once (no placeholder, no fade), and out of what screen readers read', async ({ page }) => {
    await open(page, path);
    const tiles = page.getByRole('main').locator('[data-org-logo]');
    await expect(tiles).not.toHaveCount(0);
    // The first, on screen at first paint, fetched at once.
    await expect(tiles.first().locator('img[data-main-image]')).toHaveAttribute('loading', 'eager');
    for (const tile of await tiles.all()) {
      const name = await tile.getAttribute('data-org-logo');
      await expect(tile, `${name}: decorative`).toHaveAttribute('aria-hidden', 'true');
      await tile.scrollIntoViewIfNeeded();
      const picture = tile.locator('img[data-main-image]');
      if (await picture.count()) {
        await expect.poll(() => picture.evaluate(loaded), `${name}: its logo loads`).toBe(true);
        await expect(picture, `${name}: appears at once`).toHaveCSS('transition-property', 'none');
        await expect(tile.locator('[data-placeholder-image]'), `${name}: no placeholder colour`).toBeHidden();
        expect(await picture.evaluate(objectFit), `${name}: the whole logo`).toBe('contain');
        const [inside, outside] = await Promise.all([picture.boundingBox(), tile.boundingBox()]);
        expect(!!inside && !!outside && inside.x >= outside.x - 0.5 && inside.y >= outside.y - 0.5
          && inside.x + inside.width <= outside.x + outside.width + 0.5
          && inside.y + inside.height <= outside.y + outside.height + 0.5, `${name}: inside its tile`).toBe(true);
      } else {
        // No logo: the organization's initial stands in.
        await expect(tile, `${name}: its initial`).toHaveText(name?.charAt(0) || '?');
      }
    }
  });

  test('links to the full profile on LinkedIn with a button like the project cards\' ones, its icon in LinkedIn\'s blue', async ({ page }) => {
    await open(page, '/projects/');
    const style = (link: Locator): Promise<Record<string, string>> => link.evaluate((element) => {
      const css = getComputedStyle(element);
      return {
        height: `${Math.round(element.getBoundingClientRect().height)}`,
        border: `${css.borderTopWidth} ${css.borderTopStyle} ${css.borderTopColor}`,
        radius: css.borderTopLeftRadius,
        font: `${css.fontSize} ${css.fontWeight}`,
        background: css.backgroundColor,
      };
    });
    const looks = await style(page.getByRole('link', { name: 'Source Code' }).first());
    await open(page, path);
    const button = page.getByRole('main').getByRole('link', { name: 'Full profile on LinkedIn' });
    await expect(button).toHaveAttribute('href', /^https:\/\/www\.linkedin\.com\/in\/[\w-]+\/?$/);
    // Under the introduction, before the work.
    const [intro, link, work] = await Promise.all([
      page.getByRole('main').locator('h1 ~ div:has(> p)').boundingBox(),
      button.boundingBox(),
      section(page, 'Work').boundingBox(),
    ]);
    expect((link?.y ?? 0) >= (intro?.y ?? 0) + (intro?.height ?? 0), 'under the introduction').toBe(true);
    expect((link?.y ?? 0) + (link?.height ?? 0) <= (work?.y ?? 0), 'before the work').toBe(true);
    await expect(button).toHaveAttribute('rel', /noopener/);
    expect(await style(button)).toEqual(looks);
    expect(Number(looks.height), 'tall enough to tap').toBeGreaterThanOrEqual(40);
    const icon = button.locator('svg');
    await expect(icon, 'LinkedIn\'s blue').toHaveCSS('color', 'rgb(10, 102, 194)');
    // Where there is a mouse: the button fills dark, and the icon turns the colour of its text.
    if (await page.evaluate(() => window.matchMedia('(hover: hover)').matches)) {
      await button.hover();
      await expect(button).not.toHaveCSS('background-color', looks.background);
      // Both settled (their colours ease over a fifth of a second), the same.
      const colors = (): Promise<string> => button.evaluate((element) => [
        getComputedStyle(element).color, getComputedStyle(element.querySelector('svg') as Element).color,
      ].join(' / '));
      await expect.poll(async () => new Set((await colors()).split(' / ')).size, 'the icon in the text\'s colour').toBe(1);
      await expect(icon).not.toHaveCSS('color', 'rgb(10, 102, 194)');
    }
  });

  test('links a job to the site\'s page about it', async ({ page }) => {
    await open(page, path);
    const link = section(page, 'Work').locator('a[href^="/projects/"]').first();
    test.skip(await link.count() === 0, 'no job links to a project of the site');
    const href = await link.getAttribute('href');
    expect(href).toMatch(/^\/projects\/[\w-]+\/$/);
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('lands every entry\'s address just below the header', async ({ page }) => {
    test.slow();
    await open(page, path);
    const ids = await page.evaluate(() => [
      'work', 'education', 'skills',
      ...['#work > ol > li[id]', '#work ol ol > li[id]', '#education > ol > li[id]']
        .map((selector) => document.querySelector(selector)?.id),
      [...document.querySelectorAll('#work > ol > li[id]')].pop()?.id,
    ]);
    expect(ids.every(Boolean), `ids: ${ids.join(', ')}`).toBe(true);
    expect(new Set(ids).size, 'all different').toBe(ids.length);
    // Each opened afresh, as a link to it from elsewhere opens it.
    for (const id of ids) {
      await page.goto('about:blank');
      await open(page, `${path}#${id}`);
      await expect.poll(() => scrollLanded(page)).toBe(true);
      await expectJustBelowHeader(page.locator(`[id="${id}"]`));
    }
  });

  test('opens from the home page\'s job title and years of experience, and from the footer', async ({ page }) => {
    await open(page, '/');
    const ways = page.getByRole('main').locator(`a[href="${path}"]`);
    await expect(ways).toHaveText([/^.+ @ .+$/, /^more than \d+ years of experience$/]);
    expect((await ways.first().boundingBox())?.height, 'the job title, tall enough to tap').toBeGreaterThanOrEqual(40);
    // The years in their sentence.
    await expect(page.getByRole('main').locator('p', { hasText: /years of experience/ }))
      .toContainText(/software engineer with more than \d+ years of experience and a lifelong learner/);
    for (const way of [0, 1]) {
      await open(page, '/');
      await page.getByRole('main').locator(`a[href="${path}"]`).nth(way).click();
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Experience');
    }
    await open(page, '/blog/');
    await page.getByRole('contentinfo').getByRole('link', { name: 'Experience', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Experience');
  });

  test('agrees with the home page: the job held now, and the years in software', anySize, async ({ page }) => {
    const years = await homeYears(page);
    const hero = await page.getByRole('main').locator(`a[href="${path}"]`).first().textContent();
    await open(page, path);
    const company = (await jobs(page).first().getByRole('heading', { level: 3 }).textContent())?.trim();
    expect(hero?.trim()).toBe(`${await currentTitle(page)} @ ${company}`);
    await expect(page.getByRole('main').locator('h1 ~ div:has(> p)')).toContainText(new RegExp(`\\b${years}\\b`));
  });

  test('tells search engines whose career it is: title, description, type and structured data', anySize, async ({ page, request }) => {
    const years = await homeYears(page);
    const name = (await page.getByRole('heading', { level: 1 }).textContent())?.trim() || '';
    const homeData = (await page.locator('script[type="application/ld+json"]').allTextContents())
      .map((json) => JSON.parse(json)).find((item) => item['@type'] === 'Person');

    // As served, before any script runs (what most crawlers read).
    const served = await (await request.get(path)).text();
    // (Its tags' attributes in any order.)
    expect(served).toMatch(/<meta[^>]*\sproperty="og:type"[^>]*\scontent="profile"/);
    expect(served).toMatch(/<meta[^>]*\sname="description"[^>]*\scontent="[^"]+"/);
    expect(served).toContain('"@type":"ProfilePage"');
    expect(served).toMatch(new RegExp(`<link[^>]*\\srel="canonical"[^>]*\\shref="${productionURL}${path}"|<link[^>]*\\shref="${productionURL}${path}"[^>]*\\srel="canonical"`));

    await open(page, path);
    await expect(page).toHaveTitle(new RegExp(`Experience.*${name}`));
    const description = await page.locator('meta[name="description"]').getAttribute('content') || '';
    expect(description.length, 'a search result\'s length').toBeGreaterThanOrEqual(120);
    expect(description.length, 'a search result\'s length').toBeLessThanOrEqual(160);
    expect(description).toContain(`${years} years`);
    expect(description).toContain(name);

    const data = (await page.locator('script[type="application/ld+json"]').allTextContents())
      .map((json) => JSON.parse(json))
      .find((item) => item['@type'] === 'ProfilePage');
    expect(data, 'a ProfilePage').toBeTruthy();
    expect(data.url).toBe(`${productionURL}${path}`);
    expect(data.description).toBe(description);
    const person = data.mainEntity;
    expect(person['@type']).toBe('Person');
    expect(person.name).toBe(name);
    // One person across the site: the home page's.
    expect(person['@id']).toBeTruthy();
    expect(person['@id']).toBe(homeData?.['@id']);
    // What it says is what the page shows.
    const job = jobs(page).first();
    expect(person.worksFor.name).toBe((await job.getByRole('heading', { level: 3 }).textContent())?.trim());
    expect(person.jobTitle).toBe(await currentTitle(page));
    const school = (await section(page, 'Education').getByRole('heading', { level: 3 }).first()
      .textContent())?.trim();
    expect((person.alumniOf || []).map((item: { name: string }) => item.name)).toContain(school);
    const skills = await section(page, 'Skills').getByRole('definition').allTextContents();
    expect(person.knowsAbout.join(', ')).toBe(skills.map((text) => text.trim()).join(', '));
    const linkedIn = await page.getByRole('main').getByRole('link', { name: 'Full profile on LinkedIn' }).getAttribute('href');
    expect(person.sameAs).toContain(linkedIn);
    // The home page says the same of the person.
    const facts = (who: Record<string, unknown>): unknown[] => ['name', 'url', 'jobTitle', 'worksFor', 'alumniOf', 'knowsAbout', 'sameAs']
      .map((key) => who?.[key]);
    expect(facts(homeData)).toEqual(facts(person));
  });
});

// The narrowest phones still in use: everything still fits, and lines of facts wrap cleanly.
test.describe('the experience page on a 320px-wide phone', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  test('fits the width, the lines of facts wrapping whole, with no dot starting a line', async ({ page }) => {
    await open(page, path);
    expect(await noSideScroll(page), 'no scrolling sideways').toBe(true);
    const { lines, wrapped, problems } = await readFactLines(page);
    expect(lines, 'lines of facts on the page').toBeGreaterThan(0);
    // So narrow that facts do move to lines of their own (the time spent at the job held now,
    // for one): what the clipped dots are for.
    expect(wrapped, 'facts moved to a line of their own').toBeGreaterThan(0);
    expect(problems).toEqual([]);
    for (const {
      name, tile, heading, body,
    } of await readEntryBoxes(page)) {
      expect(heading.left - tile.right, `${name}: the name, beside the logo`).toBeGreaterThanOrEqual(8);
      expect(heading.right, `${name}: the name within the page`).toBeLessThanOrEqual(320);
      if (body) {
        expect(body.right, `${name}: the rest within the page`).toBeLessThanOrEqual(320);
      }
    }
  });
});

// The lines of facts whole, and the years right after each name.
const lineUp = async ({ page }: { page: Page }): Promise<void> => {
  await open(page, path);
  expect((await readFactLines(page)).problems).toEqual([]);
  await expectYearsInPlace(page);
};

// A tablet upright: the rest under the name, in line with it.
test.describe('the experience page on a 768px-wide tablet', () => {
  test.use({ viewport: { width: 768, height: 1024 } });

  test('puts each logo beside its name, the dates and the rest under the name', layOut);
  test('lays the lines of facts out whole, the years right after each name', lineUp);
});

// The narrowest screen with two columns: the names, the dates and the places have the least room.
test.describe('the experience page on a 1024px-wide laptop', () => {
  test.use({ viewport: { width: 1024, height: 768 } });

  test('puts the rest beside each name, on one line with it', layOut);
  test('lays the lines of facts out whole, the years right after each name', lineUp);
});
