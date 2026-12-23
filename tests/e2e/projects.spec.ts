import type { Locator, Page } from '@playwright/test';

import {
  anySize, expect, open, test,
} from './fixtures';
import {
  countNextTo, expectJustBelowHeader, parseNumber, ProjectCard, projectsOutOfPlace,
  readProjectCards, scrollLanded,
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

test.describe('the projects page', () => {
  test('lists every project, newest first, with their count beside the heading', async ({ page }) => {
    await open(page, '/projects/');
    // In order only once the page's scripts have sorted it: the checks after it see that page.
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
          await page.reload({ waitUntil: 'networkidle' });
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
    // A slow connection: the page is there, its scripts are not yet.
    let releaseScripts = (): void => {};
    const scriptsHeld = new Promise<void>((resolve) => { releaseScripts = resolve; });
    await page.route(/\.js$/, async (route) => {
      await scriptsHeld;
      // On to the other routes: one from another host still gets the tests' empty answer.
      await route.fallback();
    });
    try {
      await page.goto('/projects/', { waitUntil: 'domcontentloaded' });
      await sortControl(page).selectOption({ label: mostStarred.label });
      // Picked while nothing runs yet: the address is as it was (the scripts would change it).
      await expect(page).toHaveURL(/\/projects\/$/);
    } finally {
      releaseScripts();
    }
    await expect(page).toHaveURL(/\/projects\/\?sort=starsDesc$/);
    await expect.poll(() => misplaced(page, mostStarred), 'most starred first').toEqual([]);
    await expect(sortControl(page)).toHaveValue(mostStarred.value);
  });

  test('shows the newest first for a ?sort= it does not know', async ({ page }) => {
    await open(page, '/projects/?sort=nonsense');
    await expect.poll(() => misplaced(page, newest), 'newest first').toEqual([]);
    await expect(sortControl(page)).toHaveValue(newest.value);
  });

  test('goes back to the previous sort\'s address with the browser\'s Back button', async ({ page }) => {
    await open(page, '/projects/');
    await sortControl(page).selectOption({ label: mostStarred.label });
    await sortControl(page).selectOption({ label: mostAchievements.label });
    await page.goBack();
    await expect(page).toHaveURL(/\/projects\/\?sort=starsDesc$/);
    /*
      A known bug: nothing reads the address back, so the page keeps the sort picked last while its
      address says the one before. This checks today's behaviour, so that anything else that goes
      wrong here still fails; once the bug is fixed, it fails too: then expect mostStarred here.
      (After a moment, so that a page that reads the address back a little later is seen doing so.)
    */
    await page.waitForTimeout(500);
    await expect(sortControl(page), 'the known bug, pinned (see above): fixed? expect mostStarred').toHaveValue(mostAchievements.value);
    await expect.poll(() => misplaced(page, mostAchievements), 'the sort picked last').toEqual([]);
  });

  test('comes back from a project\'s page to the list as it was: its sort, the card in view', async ({ page }) => {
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
    // Once the page's scripts have sorted the cards (the page as built has another order).
    await expect.poll(() => misplaced(page, newest), 'newest first').toEqual([]);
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
    // A known bug: the built page lists the projects in the data's order; only the page's scripts
    // sort them, and the list reorders as they start. Only the order is checked here (the test
    // above checks the rest), so the expected failure hides nothing else. Remove this line once
    // it is fixed (the test then says so).
    test.fail(true, 'the built page lists the projects in the data\'s order');
    await page.goto('/projects/');
    expect(await misplaced(page, newest), 'newest first').toEqual([]);
  });
});
