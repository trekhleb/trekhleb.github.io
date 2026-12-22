import type { Locator, Page } from '@playwright/test';

import { expect, open, test } from './fixtures';
import {
  countNextTo, expectJustBelowHeader, recordAttribute, scrollLanded,
} from './read';

// The publications page: its list, its two filters and the links to one publication.

// The publications shown: the list items that have an anchor.
const rows = (page: Page): Locator => page.getByRole('main').getByRole('listitem').and(page.locator('[id]'));

// A filter's options, as their labels, what they name and the counts in them: "Authored (30)".
type FilterOption = { label: string, name: string, count: number };
const optionsOf = async (filter: Locator): Promise<FilterOption[]> => (
  (await filter.locator('option').allInnerTexts()).map((label: string) => ({
    label,
    name: label.replace(/\s*\(\d+\)$/, ''),
    count: Number(label.match(/\((\d+)\)$/)?.[1]),
  }))
);

const byType = (page: Page): Locator => page.getByRole('combobox', { name: 'Filter publications by type' });
const byPublisher = (page: Page): Locator => page.getByRole('combobox', { name: 'Filter publications by publisher' });

test.describe('the publications page', () => {
  test('lists every publication, as many as beside the heading', async ({ page }) => {
    await open(page, '/publications/');
    const count = await rows(page).count();
    expect(count).toBeGreaterThan(50);
    expect(await countNextTo(page.locator('main'), 'Publications')).toBe(count);
    await expect(byType(page).locator('option:checked')).toHaveText(`All (${count})`);
  });

  test('filters by type, each type showing as many as it says', async ({ page }) => {
    await open(page, '/publications/');
    const types = (await optionsOf(byType(page))).slice(1);
    expect(types.length).toBeGreaterThan(2);
    for (const type of types) {
      await byType(page).selectOption({ label: type.label });
      await expect(rows(page), type.label).toHaveCount(type.count);
      // The publisher filter counts what the type leaves.
      await expect(byPublisher(page).locator('option').first()).toHaveText(`All (${type.count})`);
    }
  });

  test('filters by publisher, and both filters together', async ({ page }) => {
    await open(page, '/publications/');
    const publishers = (await optionsOf(byPublisher(page))).slice(1);
    const biggest = publishers.reduce((best, next) => (next.count > best.count ? next : best));
    await byPublisher(page).selectOption({ label: biggest.label });
    await expect(rows(page)).toHaveCount(biggest.count);
    await expect(byType(page).locator('option').first()).toHaveText(`All (${biggest.count})`);

    /*
      Both together: the biggest publisher with publications of more than one type, and the rarest
      of its types, which leaves fewer than the publisher alone: as many as the type's option now
      says, each one of that type and that publisher.
    */
    let mixed: FilterOption | undefined;
    let types: FilterOption[] = [];
    for (const publisher of [...publishers].sort((a, b) => b.count - a.count)) {
      await byPublisher(page).selectOption({ label: publisher.label });
      types = (await optionsOf(byType(page))).slice(1);
      if (types.length > 1) {
        mixed = publisher;
        break;
      }
    }
    if (!mixed) {
      throw new Error('no publisher has publications of more than one type');
    }
    const rarest = types.reduce((best, next) => (next.count < best.count ? next : best));
    await byType(page).selectOption({ label: rarest.label });
    await expect(rows(page)).toHaveCount(rarest.count);
    expect(rarest.count).toBeLessThan(mixed.count);
    for (const row of await rows(page).all()) {
      await expect(row.getByText(rarest.name, { exact: true }), 'the row\'s type').toBeVisible();
      await expect(row, 'the row\'s publisher').toContainText(mixed.name);
    }

    await byType(page).selectOption({ index: 0 });
    await byPublisher(page).selectOption({ index: 0 });
    await expect(rows(page)).toHaveCount(await countNextTo(page.locator('main'), 'Publications'));
  });

  test('tells about a publisher in a tooltip that stays on screen, until Escape or a tap elsewhere', async ({ page, isMobile }) => {
    await open(page, '/publications/');
    const about = page.getByRole('main').getByRole('button', { name: /^About / }).first();
    const tooltip = page.getByRole('tooltip');
    await about.scrollIntoViewIfNeeded();
    if (isMobile) {
      // Every value the button's aria-expanded takes from here on.
      const expandedValues = await recordAttribute(about, 'aria-expanded');
      await about.tap();
      /*
        A known bug: on a phone, the first tap opens the tooltip and closes it at once (a tap is a
        hover, a focus and a click to the page, and the click toggles it); a second tap opens it.
        This checks today's behaviour, so that anything else here still fails; once the bug is
        fixed, it fails too (the tap leaves ['true']): then expect the tooltip open after the first
        tap, without a second.
      */
      await expect.poll(expandedValues, 'aria-expanded after the first tap: the known bug, pinned (see above): fixed? expect [\'true\']').toEqual(['true', 'false']);
      await about.tap();
    } else {
      await about.hover();
    }
    await expect(about).toHaveAttribute('aria-expanded', 'true');
    await expect(tooltip).toBeVisible();
    const box = await tooltip.boundingBox();
    const width = page.viewportSize()?.width || 0;
    expect(box?.x, 'the tooltip\'s left edge').toBeGreaterThanOrEqual(0);
    expect((box?.x || 0) + (box?.width || 0), 'the tooltip\'s right edge').toBeLessThanOrEqual(width);
    if (isMobile) {
      await page.getByRole('heading', { level: 1 }).tap();
    } else {
      await page.keyboard.press('Escape');
    }
    await expect(tooltip).toBeHidden();
    await expect(about).toHaveAttribute('aria-expanded', 'false');
  });

  test('opens a publisher\'s tooltip from the keyboard', async ({ page, isMobile }) => {
    test.skip(isMobile, 'a phone has no keyboard to move with');
    await open(page, '/publications/');
    // The first publication with a tooltip about its publisher, and its title's link.
    const row = rows(page).filter({ has: page.getByRole('button', { name: /^About / }) }).first();
    const about = row.getByRole('button', { name: /^About / });
    const title = row.getByRole('heading', { level: 2 }).getByRole('link');
    // Tab from the title, the link just before the button (a button, which Safari's Tab reaches
    // too).
    await title.focus();
    await page.keyboard.press('Tab');
    await expect(about).toBeFocused();
    await expect(about).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('tooltip')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('tooltip')).toBeHidden();
  });

  test('opens at a publication linked to by its anchor, in view and in focus', async ({ page }) => {
    await open(page, '/publications/');
    const ids = await rows(page).evaluateAll((items: Element[]) => items.map((item) => item.id));
    const target = ids[Math.floor(ids.length / 2)];
    // A fresh visit from a shared link, not a jump within the page already open.
    await page.goto('about:blank');
    await page.goto(`/publications/#${target}`);
    const row = page.locator(`[id="${target}"]`);
    await expect(row).toBeFocused();
    await expect(row).toBeInViewport();
    await expect.poll(() => scrollLanded(page)).toBe(true);
    await expectJustBelowHeader(row);
  });
});
