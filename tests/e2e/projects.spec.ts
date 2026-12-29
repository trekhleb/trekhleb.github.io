import type { Locator, Page } from '@playwright/test';

import {
  anySize, expect, holdPageData, hydrated, open, openBeforeScripts, reload, test,
} from './fixtures';
import {
  boxesOf, countNextTo, expectJustBelowHeader, expectPlaceKeptOnReload, expectPlaceKeptOnResize,
  expectScrolledTo, parseNumber, ProjectCard, projectsOutOfPlace, readProjectCards, recordLists,
  recordParamsLoaded, reloadInPlace, scrollLanded, scrollTo, sidewaysScroll,
} from './read';

/*
  The projects page and its sort. The ?sort= values are in links out there (the home page's
  "Projects by stars" among them), so each must open in its order, and keep it on reload.
*/
type Sort = { value: string, label: string, key: (card: ProjectCard) => string | number };
const sorts: Sort[] = [
  { value: 'startDateDesc', label: 'Newest', key: (card) => card.date },
  { value: 'starsDesc', label: 'Most starred', key: (card) => card.stars },
  { value: 'achievementsDesc', label: 'Most achievements', key: (card) => card.achievements },
];
const [newest, mostStarred, mostAchievements] = sorts;

// The cards out of place for a sort, or shown twice or not at all; empty when the page shows every
// project once, in the sort's order.
const misplaced = (page: Page, sort: Sort): Promise<string[]> => projectsOutOfPlace(page, sort.key);
const sortControl = (page: Page): Locator => page.getByRole('combobox', { name: 'Sort by: projects' });

// The page at an address, sorted: by its dropdown, and by the order of its list.
const expectSort = async (page: Page, sort: Sort, address: string): Promise<void> => {
  await expect(page).toHaveURL(address);
  await expect(sortControl(page), `the sort at ${address}`).toHaveValue(sort.value);
  await expect.poll(() => misplaced(page, sort), `"${sort.label}" order at ${address}`).toEqual([]);
};

test.describe('the projects page', () => {
  test('lists every project, newest first, with their count beside the heading', async ({ page }) => {
    await open(page, '/projects/');
    await expect.poll(() => misplaced(page, newest), 'newest first').toEqual([]);
    await expect(sortControl(page)).toHaveValue(newest.value);
    await expect(sortControl(page).locator('option:checked')).toHaveText(newest.label);
    const cards = await readProjectCards(page);
    expect(cards.length).toBeGreaterThan(10);
    expect(await countNextTo(page.locator('main'), 'Projects')).toBe(cards.length);
    expect(cards.filter((card) => !/^\d{4}-\d{2}/.test(card.date)), 'cards without a start date').toEqual([]);
  });

  sorts.forEach((sort: Sort) => {
    // The bug this guards against: ?sort=starsDesc opened showing "Newest" and rewrote its address.
    test(`opens ?sort=${sort.value} sorted "${sort.label}", and keeps it on reload`, async ({ page }) => {
      for (const visit of ['open', 'reload']) {
        if (visit === 'open') {
          await open(page, `/projects/?sort=${sort.value}`);
        } else {
          await reload(page);
        }
        await expect.poll(() => misplaced(page, sort), `"${sort.label}" order after ${visit}`).toEqual([]);
        await expect(sortControl(page), `the sort after ${visit}`).toHaveValue(sort.value);
        await expect(page, `the address after ${visit}`).toHaveURL(new RegExp(`/projects/\\?sort=${sort.value}$`));
      }
    });
  });

  test('sorts as the reader picks, and puts the sort in the address', async ({ page }) => {
    await open(page, '/projects/');
    for (const sort of [mostStarred, mostAchievements, newest]) {
      await sortControl(page).selectOption({ label: sort.label });
      await expect(page).toHaveURL(new RegExp(`/projects/\\?sort=${sort.value}$`));
      await expect.poll(() => misplaced(page, sort), `"${sort.label}" order`).toEqual([]);
    }
  });

  test('takes up a sort picked before the page\'s scripts have started', async ({ page }) => {
    await openBeforeScripts(page, '/projects/', async () => {
      await sortControl(page).selectOption({ label: mostStarred.label });
      // Picked while nothing runs yet: the address is as it was (the scripts would change it).
      await expect(page).toHaveURL(/\/projects\/$/);
    });
    await expect(page).toHaveURL(/\/projects\/\?sort=starsDesc$/);
    await expect.poll(() => misplaced(page, mostStarred), 'most starred first').toEqual([]);
    await expect(sortControl(page)).toHaveValue(mostStarred.value);
  });

  test('shows the newest first for a ?sort= it does not know', async ({ page }) => {
    await open(page, '/projects/?sort=nonsense');
    await expect.poll(() => misplaced(page, newest), 'newest first').toEqual([]);
    await expect(sortControl(page)).toHaveValue(newest.value);
  });

  // The bug this guards against: Back changed the address, and the list stayed as it was.
  test('goes back and forward through the sorts picked, each with the list it had', async ({ page }) => {
    const names = async (): Promise<string[]> => (
      (await readProjectCards(page)).map((card) => card.name)
    );
    await open(page, '/projects/');
    await sortControl(page).selectOption({ label: mostStarred.label });
    await expectSort(page, mostStarred, '/projects/?sort=starsDesc');
    const starred = await names();
    await sortControl(page).selectOption({ label: mostAchievements.label });
    await expectSort(page, mostAchievements, '/projects/?sort=achievementsDesc');
    await page.goBack();
    await expectSort(page, mostStarred, '/projects/?sort=starsDesc');
    expect(await names(), 'the same list, projects with as many stars included').toEqual(starred);
    await page.goBack();
    await expectSort(page, newest, '/projects/');
    await page.goForward();
    await expectSort(page, mostStarred, '/projects/?sort=starsDesc');
    await page.goForward();
    await expectSort(page, mostAchievements, '/projects/?sort=achievementsDesc');
  });

  test('comes back from another site to its sort, with no step added to the history', async ({ page }) => {
    const address = '/projects/?sort=starsDesc';
    await open(page, address);
    // After a reload, Safari puts the sort back in the dropdown itself, before the scripts start:
    // the page must not take that for a new pick.
    await reload(page);
    await page.goto('about:blank');
    await page.goBack({ waitUntil: 'networkidle' });
    await hydrated(page);
    await expectSort(page, mostStarred, address);
    // A step added here would have taken the place of the one ahead.
    await page.goForward();
    await expect(page).toHaveURL('about:blank');
  });

  test('shows the newest first again from the menu\'s "Projects", and the sorted list on Back', async ({ page }) => {
    const menuItem = page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Projects' });
    await open(page, '/projects/');
    await sortControl(page).selectOption(mostStarred.value);
    await expectSort(page, mostStarred, '/projects/?sort=starsDesc');
    await scrollTo(page, 900);
    // The click alone: Playwright's own scrolls the page first, as the menu sticks to its top.
    await menuItem.dispatchEvent('click');
    await expectSort(page, newest, '/projects/');
    await expectScrolledTo(page, 0);
    await expect(page.locator('#gatsby-announcer'), 'read out').toHaveText('Navigated to Projects');
    await page.goBack();
    await expectSort(page, mostStarred, '/projects/?sort=starsDesc');
    await expectScrolledTo(page, 900);
    await page.goForward();
    await expectSort(page, newest, '/projects/');
    await expectScrolledTo(page, 0);
    await reloadInPlace(page);
    await expectScrolledTo(page, 0);
    // Once more, from the whole list: up to its top, with no other step to go back through.
    await scrollTo(page, 900);
    const steps = await page.evaluate(() => window.history.length);
    await menuItem.dispatchEvent('click');
    await expectScrolledTo(page, 0);
    expect(await page.evaluate(() => window.history.length), 'steps in the history').toBe(steps);
  });

  // The bugs this guards against: the site's router knows one place per page, and took the reader
  // to the last one in every list; and a list sorted a frame too late took them along with a card.
  test('puts the reader back where they were in each list, on Back and on Forward', async ({ page }) => {
    await open(page, '/projects/');
    await scrollTo(page, 2500);
    await sortControl(page).selectOption(mostStarred.value);
    await scrollTo(page, 700);
    for (const time of ['once', 'twice']) {
      await page.goBack();
      await expectSort(page, newest, '/projects/');
      await test.step(`back, ${time}`, () => expectScrolledTo(page, 2500));
      await page.goForward();
      await expectSort(page, mostStarred, '/projects/?sort=starsDesc');
      await test.step(`forward, ${time}`, () => expectScrolledTo(page, 700));
    }
  });

  // The bug this guards against: the page starts from the newest first, and once sorted, it moved
  // away from the reader's place along with a card in view.
  test('leaves the reader where they are on a reload, near the end of the list too', async ({ page }) => {
    await open(page, '/projects/?sort=starsDesc');
    await expectSort(page, mostStarred, '/projects/?sort=starsDesc');
    await expectPlaceKeptOnReload(page);
  });

  test('keeps the card the reader is at in view as the window gets narrower', async ({ page, isMobile, browserName }) => {
    test.skip(isMobile || browserName === 'webkit', 'a phone\'s window keeps its size, and Safari does not do this');
    await open(page, '/projects/');
    await expectPlaceKeptOnResize(page, page.getByRole('link', { name: /^Learn more about / }));
  });

  // The bug this guards against: the site had not loaded the address gone back to, and the page
  // went blank.
  test('shows the list that the reader goes back to while the page is still loading', async ({ page }) => {
    await open(page, '/projects/');
    await sortControl(page).selectOption(mostStarred.value);
    await sortControl(page).selectOption(mostAchievements.value);
    const releaseData = await holdPageData(page);
    await page.reload({ waitUntil: 'commit' });
    await page.waitForFunction(() => '___loader' in window);
    await page.evaluate(() => window.history.back());
    await expect(page).toHaveURL('/projects/?sort=starsDesc');
    releaseData();
    await expectSort(page, mostStarred, '/projects/?sort=starsDesc');
  });

  // The bug this guards against: the sort was read from the next page's address, which has none,
  // and the list changed for as long as that page took to load.
  test('stays sorted on the way to a page that is not loaded yet', async ({ page }) => {
    await open(page, '/projects/?sort=starsDesc');
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Blog' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Blog');
    await page.goBack();
    // After a reload, the site has no page loaded but this one.
    await reload(page);
    await expectSort(page, mostStarred, '/projects/?sort=starsDesc');
    const lists = await recordLists(page);
    await page.goForward();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Blog');
    expect(await lists(), 'the lists shown on the way').toHaveLength(1);
  });

  test('comes back from a project\'s page to the list as it was: its sort, the card in view', async ({ page }) => {
    const loaded = recordParamsLoaded(page);
    await open(page, `/projects/?sort=${mostStarred.value}`);
    await expect.poll(() => misplaced(page, mostStarred), 'most starred first').toEqual([]);
    const cards = await readProjectCards(page);
    // A card well down the list, so the list scrolls to it.
    const card = cards[Math.min(9, cards.length - 1)];
    const link = page.getByRole('link', { name: `Learn more about ${card.name}`, exact: true });
    await link.evaluate((element: Element) => element.scrollIntoView({ block: 'center' }));
    await link.click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(card.name);
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`/projects/\\?sort=${mostStarred.value}$`));
    await expect(sortControl(page)).toHaveValue(mostStarred.value);
    await expect.poll(() => misplaced(page, mostStarred), 'still most starred first').toEqual([]);
    await expect(link, 'back where the reader left the list').toBeInViewport();
    expect(loaded, 'loaded on the way').toEqual([]);
  });

  // Reached by a link, the page's place is kept by the site's router, by a key in the browser's
  // history. The bug this guards against: a sort dropped the key, and Back opened the list's top.
  test('comes back to a list reached by a link and then sorted, where the reader left it', async ({ page }) => {
    const menu = page.getByRole('navigation', { name: 'Main navigation' });
    await open(page, '/blog/');
    await menu.getByRole('link', { name: 'Projects' }).click();
    await sortControl(page).selectOption({ label: mostStarred.label });
    await expect.poll(() => misplaced(page, mostStarred), 'most starred first').toEqual([]);
    const cards = await readProjectCards(page);
    const card = cards[Math.min(6, cards.length - 1)];
    const link = page.getByRole('link', { name: `Learn more about ${card.name}`, exact: true });
    await link.evaluate((element: Element) => element.scrollIntoView({ block: 'center' }));
    await link.click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(card.name);
    await page.goBack();
    await expect.poll(() => misplaced(page, mostStarred), 'still most starred first').toEqual([]);
    await expect(link, 'back where the reader left the list').toBeInViewport();
  });

  test('keeps the sort and the stars above the list in place on every screen, whatever the sort', async ({ page, isMobile }) => {
    await open(page, '/projects/');
    const totalStars = page.getByText(/^Total stars:/).locator('..');
    // The narrowest phones; an upright iPad and a desktop.
    for (const width of isMobile ? [360, 320] : [820, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      const places = [];
      for (const sort of sorts) {
        await sortControl(page).selectOption(sort.value);
        places.push(await boxesOf(sortControl(page), totalStars));
      }
      const [[sorter, stars]] = places;
      expect(places, `${width}px: the same in every sort`).toEqual(sorts.map(() => [sorter, stars]));
      if (isMobile) {
        expect(stars.top, `${width}px: the stars under the sort`).toBeGreaterThanOrEqual(sorter.bottom);
        expect(Math.round(sorter.height), `${width}px: tall enough for a finger`).toBeGreaterThanOrEqual(40);
      } else {
        const middles = [sorter, stars].map((box) => (box.top + box.bottom) / 2);
        expect(Math.abs(middles[0] - middles[1]), `${width}px: in one line (${middles})`).toBeLessThan(2);
        expect(stars.left, `${width}px: the stars after the sort`).toBeGreaterThan(sorter.right);
      }
      expect(Math.max(sorter.right, stars.right), `${width}px: the right edge`).toBeLessThanOrEqual(width);
      expect(await sidewaysScroll(page), `${width}px: scrolls sideways by`).toBeLessThanOrEqual(0);
    }
  });

  test('adds up the stars and the achievements of the projects shown', anySize, async ({ page }) => {
    await open(page, '/projects/');
    const cards = await readProjectCards(page);
    const text = await page.locator('main').innerText();
    const sum = (numbers: number[]): number => numbers.reduce((all, number) => all + number, 0);

    // "Total stars: 257.9K": a card's stars from a thousand up, and the total, are rounded to a
    // hundred (±50); fewer are shown exactly.
    const totalStars = text.match(/Total stars:\s*([\d.]+K?)/)?.[1];
    expect(totalStars, 'the total of stars').toBeTruthy();
    const cardStars = sum(cards.map((card: ProjectCard) => card.stars));
    const rounded = cards.filter((card: ProjectCard) => card.stars >= 1000).length;
    expect(Math.abs(parseNumber(totalStars || '') - cardStars)).toBeLessThanOrEqual(50 * (rounded + 1));

    // "277 achievements across 20 of 28 projects".
    const footnote = text.match(/(\d+) achievements? across (\d+) of (\d+) projects?/);
    expect(footnote, 'the achievements footnote').toBeTruthy();
    const [, achievements, withAchievements, projects] = (footnote || []).map(Number);
    expect(achievements).toBe(sum(cards.map((card: ProjectCard) => card.achievements)));
    const withSome = cards.filter((card: ProjectCard) => card.achievements > 0);
    expect(withAchievements).toBe(withSome.length);
    expect(projects).toBe(cards.length);
  });

  test('shows a project\'s other tags with "+ more", and hides them with "- less", on its page', async ({ page }) => {
    // The projects page's cards show no tags; a project's own page shows its first three. The
    // first project, in the list's order, with more than three.
    await open(page, '/projects/');
    const pages = await page.getByRole('link', { name: /^Learn more about / })
      .evaluateAll((links: Element[]) => links.map((link) => link.getAttribute('href') || ''));
    // The list of tags with the button, whichever way it reads ("+ more" or "- less").
    const tags = page.getByRole('main').getByRole('list')
      .filter({ has: page.getByRole('button', { name: /^(\+ more|- less)$/ }) })
      .first();
    for (const path of pages) {
      await open(page, path);
      if (await tags.count()) {
        break;
      }
    }
    await expect(tags, 'a project page with more than three tags').toBeVisible();
    const more = tags.getByRole('button', { name: '+ more' });
    const shown = await tags.getByRole('listitem').count();
    await expect(more).toHaveAttribute('aria-expanded', 'false');
    await more.click();
    const less = tags.getByRole('button', { name: '- less' });
    await expect(less).toHaveAttribute('aria-expanded', 'true');
    expect(await tags.getByRole('listitem').count()).toBeGreaterThan(shown);
    await less.click();
    await expect(tags.getByRole('button', { name: '+ more' })).toBeVisible();
    await expect(tags.getByRole('listitem')).toHaveCount(shown);
  });

  test('opens a project\'s page from its card', async ({ page }) => {
    await open(page, '/projects/');
    const [first] = await readProjectCards(page);
    await page.getByRole('link', { name: `Learn more about ${first.name}`, exact: true }).click();
    await expect(page).toHaveURL(/\/projects\/[^/]+\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(first.name);
  });

  test('opens a project\'s achievements from the "Achievements" link on its card', async ({ page }) => {
    await open(page, '/projects/');
    await expect.poll(() => misplaced(page, newest), 'newest first').toEqual([]);
    // The first card with achievements, and its link ("/projects/<project>#achievements", the one
    // link of the site built without a trailing slash).
    const card = (await readProjectCards(page)).find((projectCard) => projectCard.achievements > 0);
    const link = page.getByRole('main').getByRole('link', { name: 'Achievements', exact: true }).first();
    const project = (await link.getAttribute('href'))?.match(/^\/projects\/([^/#]+)\/?#achievements$/)?.[1];
    expect(project, 'the link\'s project').toBeTruthy();
    await link.click();
    await expect(page).toHaveURL(new RegExp(`/projects/${project}/?#achievements$`));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(card?.name || '');
    const achievements = page.getByRole('region', { name: 'Achievements' });
    // Clear of the sticky header (in view alone would pass under it).
    await expect.poll(() => scrollLanded(page)).toBe(true);
    await expectJustBelowHeader(page.locator('[id="achievements"]'));
    expect(await countNextTo(achievements, 'Achievements')).toBe(card?.achievements);
  });
});

// The page as built, before (or without) its scripts: what search engines, readers without
// JavaScript and everyone's first paint see.
test.describe('the projects page without scripts', () => {
  test.use({ javaScriptEnabled: false });

  test('lists every project, as many as beside the heading, under the sort "Newest"', anySize, async ({ page }) => {
    await page.goto('/projects/');
    await expect(sortControl(page).locator('option[selected]')).toHaveText(newest.label);
    const cards = await readProjectCards(page);
    expect(cards.length).toBeGreaterThan(10);
    expect(await countNextTo(page.locator('main'), 'Projects')).toBe(cards.length);
  });

  test('lists the projects newest first, as its sort says', anySize, async ({ page }) => {
    await page.goto('/projects/');
    expect(await misplaced(page, newest), 'newest first').toEqual([]);
  });
});
