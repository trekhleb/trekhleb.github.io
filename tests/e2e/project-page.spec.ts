import type { Locator, Page } from '@playwright/test';

import { expect, open, test } from './fixtures';
import {
  AchievementCard, countNextTo, dateKey, expectJustBelowHeader, latestFirst, notOnce, outOfOrder,
  readAchievementCards, readProjectCards, scrollLanded,
} from './read';

/*
  A project page's achievements: their sort, their pictures and the links to one card. The tests
  take the project with the most achievements, whichever it is.
*/
type OpenedProject = { path: string, count: number };
const openProjectWithMostAchievements = async (page: Page): Promise<OpenedProject> => {
  await open(page, '/projects/');
  const cards = await readProjectCards(page);
  const top = cards.reduce((best, card) => (card.achievements > best.achievements ? card : best));
  await page.getByRole('link', { name: `Learn more about ${top.name}`, exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(top.name);
  return { path: new URL(page.url()).pathname, count: top.achievements };
};

/*
  The orders, as keys that sort up: by date, a year or a month counting as its end, cards without
  a date last; or the cards that show the work used or cited first, each group newest first.
*/
type Order = 'oldest' | 'newest' | 'usedFirst';
const undated = (card: AchievementCard): string => (card.date ? '0' : '1');
const orderKeys: Record<Order, (card: AchievementCard) => string> = {
  oldest: (card) => `${undated(card)} ${dateKey(card.date)}`,
  newest: (card) => `${undated(card)} ${latestFirst(dateKey(card.date))}`,
  usedFirst: (card) => `${card.use ? 0 : 1} ${undated(card)} ${latestFirst(dateKey(card.date))}`,
};
// The cards out of place for an order, and any of `all` (the cards' anchors) shown twice or not
// at all; empty when the page shows each card once, in that order.
const misplaced = async (page: Page, order: Order, all: string[]): Promise<string[]> => {
  const cards = await readAchievementCards(page);
  return [
    ...outOfOrder(cards, orderKeys[order], 'up', (card) => card.id),
    ...notOnce(cards.map((card) => card.id), all),
  ];
};
const sortControl = (page: Page): Locator => page.getByRole('combobox', { name: 'Sort by: achievements' });

// The first achievement card with several pictures, by its anchor (so it is the same card after a
// re-sort), and its dot for the second picture.
const cardWithPictures = async (page: Page): Promise<{ card: Locator, secondDot: Locator }> => {
  const dot = page.getByRole('button', { name: /^Show picture 2 of \d+$/ });
  const first = page.getByRole('region', { name: 'Achievements' }).locator('[id]').filter({ has: dot }).first();
  const card = page.locator(`[id="${await first.getAttribute('id')}"]`);
  return { card, secondDot: card.getByRole('button', { name: /^Show picture 2 of \d+$/ }) };
};

test.describe('a project page', () => {
  // The project with the most achievements has the longest page of the site, with a hundred cards
  // and more to start up: in Safari and Firefox, on CI's machines, its tests take a while.
  test.describe.configure({ timeout: 90_000 });

  test('lists its achievements oldest first, as many as the projects page says', async ({ page }) => {
    const project = await openProjectWithMostAchievements(page);
    await expect(sortControl(page)).toHaveValue('oldest');
    const cards = await readAchievementCards(page);
    expect(await misplaced(page, 'oldest', cards.map((card) => card.id)), 'oldest first').toEqual([]);
    expect(cards).toHaveLength(project.count);
    // Most with their date (without dates, any order would pass for a sort by date).
    expect(cards.filter((card) => card.date).length, 'cards with a date').toBeGreaterThan(cards.length / 2);
    expect(await countNextTo(page.getByRole('region', { name: 'Achievements' }), 'Achievements')).toBe(cards.length);
  });

  test('sorts its achievements newest first, or used & cited first, and starts over on reload', async ({ page }) => {
    const project = await openProjectWithMostAchievements(page);
    // Every card, as the page opens: as many as the projects page says.
    const all = (await readAchievementCards(page)).map((card) => card.id);
    expect(all).toHaveLength(project.count);

    await sortControl(page).selectOption({ label: 'Newest' });
    await expect.poll(() => misplaced(page, 'newest', all), 'newest first').toEqual([]);

    await sortControl(page).selectOption({ label: 'Used & cited first' });
    await expect.poll(() => misplaced(page, 'usedFirst', all), 'used & cited first').toEqual([]);
    expect((await readAchievementCards(page)).filter((card) => card.use).length, 'cards that show the work used').toBeGreaterThan(0);

    // The sort stays out of the address, so a reload or a shared link starts from the oldest.
    await expect(page).toHaveURL(new RegExp(`${project.path}$`));
    await page.reload({ waitUntil: 'networkidle' });
    await expect(sortControl(page)).toHaveValue('oldest');
    expect(await misplaced(page, 'oldest', all), 'oldest first').toEqual([]);
  });

  test('keeps the picture a card shows when the cards are re-sorted', async ({ page }) => {
    await openProjectWithMostAchievements(page);
    const { card, secondDot } = await cardWithPictures(page);
    await secondDot.click();
    await expect(secondDot).toHaveAttribute('aria-current', 'true');
    await expect(card.getByRole('group', { name: /^2 of \d+$/ })).toBeInViewport();

    // Re-sorting moves the card; it must still be on its second picture.
    await sortControl(page).selectOption({ label: 'Newest' });
    await card.scrollIntoViewIfNeeded();
    await expect(secondDot).toHaveAttribute('aria-current', 'true');
    await expect(card.getByRole('group', { name: /^2 of \d+$/ })).toBeInViewport();
  });

  test('moves a card through its pictures with its arrows, which stop at either end', async ({ page, isMobile }) => {
    test.skip(isMobile, 'the arrows are for a mouse: a phone swipes');
    await openProjectWithMostAchievements(page);
    const { card } = await cardWithPictures(page);
    await card.scrollIntoViewIfNeeded();
    const previous = card.getByRole('button', { name: 'Previous picture' });
    const next = card.getByRole('button', { name: 'Next picture' });
    const dots = card.getByRole('button', { name: /^Show picture \d+ of \d+$/ });
    const count = await dots.count();
    await expect(previous).toBeDisabled();
    for (let index = 2; index <= count; index += 1) {
      await next.click();
      await expect(card.getByRole('button', { name: `Show picture ${index} of ${count}` })).toHaveAttribute('aria-current', 'true');
    }
    await expect(next).toBeDisabled();
    await previous.click();
    await expect(card.getByRole('button', { name: `Show picture ${count - 1} of ${count}` })).toHaveAttribute('aria-current', 'true');
  });

  test('moves a card to its next picture with a swipe, on a phone', async ({ page, isMobile, browserName }) => {
    test.skip(!isMobile, 'a desktop has the arrows (above)');
    await openProjectWithMostAchievements(page);
    const { card, secondDot } = await cardWithPictures(page);
    // The row of pictures, which scrolls sideways under a finger and snaps to one picture: in the
    // middle of the screen, clear of the sticky header.
    const row = card.getByRole('group', { name: /^1 of \d+$/ }).locator('..');
    await row.evaluate((element: Element) => element.scrollIntoView({ block: 'center' }));
    const box = await row.boundingBox();
    if (!box) {
      throw new Error('the row of pictures is not on screen');
    }
    if (browserName === 'chromium') {
      // A finger on the picture, drawn from right to left over a little more than half of it.
      const cdp = await page.context().newCDPSession(page);
      const y = Math.round(box.y + box.height / 2);
      const at = (share: number): { x: number, y: number }[] => (
        [{ x: Math.round(box.x + box.width * share), y }]
      );
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0.8) });
      for (let step = 1; step <= 10; step += 1) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(0.8 - 0.06 * step) });
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
      // Mobile Safari takes no made-up swipe: the row scrolls by a picture, as under a finger.
      await row.evaluate((element: HTMLElement) => element.scrollBy({ left: element.clientWidth }));
    }
    await expect(secondDot).toHaveAttribute('aria-current', 'true');
    await expect(card.getByRole('group', { name: /^2 of \d+$/ })).toBeInViewport({ ratio: 0.9 });
  });

  test('opens a card\'s pictures in a viewer, and the card follows it', async ({ page }) => {
    await openProjectWithMostAchievements(page);
    const { card, secondDot } = await cardWithPictures(page);
    await card.getByRole('link', { name: 'Open the screenshot' }).first().click();

    const viewer = page.getByRole('dialog');
    await expect(viewer).toBeVisible();
    await viewer.getByRole('button', { name: /^Show picture 2 of \d+$/ }).click();
    await expect(viewer.getByText(/^Picture 2 of \d+$/)).toBeAttached();
    await viewer.getByRole('button', { name: 'Close' }).click();
    await expect(viewer).toBeHidden();

    // The card shows the picture the viewer closed on.
    await expect(secondDot).toHaveAttribute('aria-current', 'true');
  });

  test('works the viewer by keyboard, and gives the focus back to the card', async ({ page, isMobile }) => {
    test.skip(isMobile, 'a phone has no keyboard');
    await openProjectWithMostAchievements(page);
    const { card } = await cardWithPictures(page);
    await card.getByRole('link', { name: 'Open the screenshot' }).first().focus();
    await page.keyboard.press('Enter');
    const viewer = page.getByRole('dialog');
    await expect(viewer).toBeFocused();

    // The arrows wait for the opening to land: press again until the viewer has moved on.
    await expect(async () => {
      if (await viewer.getByText(/^Picture 1 of \d+$/).count()) {
        await page.keyboard.press('ArrowRight');
      }
      await expect(viewer.getByText(/^Picture 2 of \d+$/)).toBeAttached({ timeout: 1000 });
    }).toPass();
    // End and Home go to the last picture and back to the first; the full-size file is a link away.
    await page.keyboard.press('End');
    await expect(viewer.getByText(/^Picture (\d+) of \1$/)).toBeAttached();
    await page.keyboard.press('Home');
    await expect(viewer.getByText(/^Picture 1 of \d+$/)).toBeAttached();
    const fullSize = viewer.getByRole('link', { name: 'Open the full-size picture in a new tab' });
    await expect(fullSize).toHaveAttribute('href', /\.(png|jpe?g|webp|gif)$/);
    await page.keyboard.press('ArrowRight');
    await expect(viewer.getByText(/^Picture 2 of \d+$/)).toBeAttached();
    await page.keyboard.press('Escape');
    await expect(viewer).toBeHidden();
    await expect.poll(() => card.evaluate((element) => element.contains(document.activeElement)), 'focus back on the card').toBe(true);
    await expect(card.getByRole('button', { name: /^Show picture 2 of \d+$/ })).toHaveAttribute('aria-current', 'true');
  });

  test('opens at a card linked to by its anchor, the card in view and in focus', async ({ page }) => {
    const project = await openProjectWithMostAchievements(page);
    const cards = await readAchievementCards(page);
    const target = cards[Math.floor(cards.length / 2)];
    // A fresh visit from a shared link, not a jump within the page already open.
    await page.goto('about:blank');
    await page.goto(`${project.path}#${target.id}`);
    const card = page.locator(`[id="${target.id}"]`);
    // Once the page's scripts have started, which takes a while on this long page.
    await expect(card).toBeFocused({ timeout: 15_000 });
    await expect(card).toBeInViewport({ timeout: 15_000 });
    await expect.poll(() => scrollLanded(page)).toBe(true);
    await expectJustBelowHeader(card);
  });
});
