import type { Locator, Page } from '@playwright/test';

import {
  anySize, expect, open, tabKey, test,
} from './fixtures';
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

// The publications whose publisher has a tooltip, and a row's button that opens it.
const rowsWithTooltip = (page: Page): Locator => (
  rows(page).filter({ has: page.getByRole('button', { name: /^About / }) })
);
const aboutButton = (row: Locator): Locator => row.getByRole('button', { name: /^About / });

// The tooltip a button opens, by the id it names (aria-controls): not any other that is open (a
// button the scrolling page brings under a resting mouse opens its own).
const tooltipOf = async (button: Locator): Promise<Locator> => (
  button.page().locator(`[id="${await button.getAttribute('aria-controls')}"]`)
);

// In the browser: a tooltip's links, where they go and how they open.
type TooltipLink = { href: string, target: string | null, rel: string };
const readLinks = (links: Element[]): TooltipLink[] => links.map((link) => ({
  href: link.getAttribute('href') || '',
  target: link.getAttribute('target'),
  rel: link.getAttribute('rel') || '',
}));

// In the browser: whether an open tooltip covers another row's button.
const coversAnotherButton = (tooltip: Element): boolean => {
  const box = tooltip.getBoundingClientRect();
  return [...document.querySelectorAll('main button[aria-label^="About "]')].some((other) => {
    const at = other.getBoundingClientRect();
    return !tooltip.parentElement?.contains(other) && at.top < box.bottom && at.bottom > box.top
      && at.left < box.right && at.right > box.left;
  });
};

// In the browser: scrolls an element near the top of the screen, just below the sticky header.
const nearTheTop = (element: Element): void => {
  window.scrollBy(0, element.getBoundingClientRect().top - 120);
};

// In the browser: whatever is drawn over a tooltip (it should own every point of its box).
const drawnOver = (tooltip: Element): string[] => {
  const card = tooltip.querySelector('.shared-tooltip-content') || tooltip;
  const box = card.getBoundingClientRect();
  const found: string[] = [];
  for (let x = box.left + 4; x < box.right - 4; x += 16) {
    for (let y = box.top + 4; y < box.bottom - 4; y += 16) {
      const top = document.elementFromPoint(x, y);
      if (!top) {
        found.push('(off screen: not checked)');
      } else if (!tooltip.contains(top)) {
        const name = top.getAttribute('aria-label') || top.closest('[aria-label]')?.getAttribute('aria-label') || '';
        found.push(`${top.tagName.toLowerCase()} ${name}`.trim());
      }
    }
  }
  return [...new Set(found)];
};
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
    const tooltip = await tooltipOf(about);
    await about.scrollIntoViewIfNeeded();
    if (isMobile) {
      // Every value the button's aria-expanded takes from here on: one tap opens it, and it stays
      // open (a tap is a hover, a focus and a click to the page: none of them may close it again).
      const expandedValues = await recordAttribute(about, 'aria-expanded');
      await about.tap();
      await expect.poll(expandedValues, 'aria-expanded after a tap').toEqual(['true']);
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

  test('tells who each publisher is in its tooltip, with links that open in a new tab', anySize, async ({ page }) => {
    // Every publisher's tooltip, one after another.
    test.setTimeout(120_000);
    await open(page, '/publications/');
    const buttons = page.getByRole('main').getByRole('button', { name: /^About / });
    const labels = [...new Set(await buttons.evaluateAll((all: Element[]) => (
      all.map((button) => button.getAttribute('aria-label') || '')
    )))];
    expect(labels.length, 'publishers with a tooltip').toBeGreaterThan(5);
    const problems: string[] = [];
    for (const label of labels) {
      const button = buttons.and(page.getByLabel(label, { exact: true })).first();
      await button.scrollIntoViewIfNeeded();
      await button.hover();
      const tooltip = await tooltipOf(button);
      await expect(tooltip, label).toBeVisible();
      const publisher = label.replace(/^About /, '');
      const text = await tooltip.innerText();
      const links = await tooltip.getByRole('link').evaluateAll(readLinks);
      problems.push(
        // ("Sidebar.io" may read "Sidebar … sidebar.io".)
        ...(text.toLowerCase().includes(publisher.toLowerCase()) ? [] : [`${label}: the tooltip does not name ${publisher}`]),
        ...(links.length ? [] : [`${label}: no link`]),
        ...links
          .filter((link) => !/^https?:\/\//.test(link.href) || link.target !== '_blank' || !/noopener/.test(link.rel))
          .map((link) => `${label}: ${link.href} (a web address, opened in a new tab with noopener)`),
      );
      await page.keyboard.press('Escape');
      await expect(tooltip, label).toBeHidden();
    }
    expect(problems).toEqual([]);
  });

  test('draws an open tooltip above the rest of the page', async ({ page, isMobile }) => {
    await open(page, '/publications/');
    // A tooltip that covers another row's button (a check that something could be drawn over it).
    const triggers = rowsWithTooltip(page);
    let covered = false;
    let tooltip = page.getByRole('tooltip');
    for (let index = 0; index < 8 && !covered; index += 1) {
      const button = aboutButton(triggers.nth(index));
      tooltip = await tooltipOf(button);
      // Near the top of the screen, below the header: the whole tooltip fits below it.
      await button.evaluate(nearTheTop);
      if (isMobile) {
        await button.tap();
      } else {
        await button.hover();
      }
      await expect(tooltip).toBeVisible();
      covered = await tooltip.evaluate(coversAnotherButton);
      if (!covered) {
        await page.keyboard.press('Escape');
        await expect(tooltip).toBeHidden();
      }
    }
    expect(covered, 'an open tooltip over another row\'s button').toBe(true);
    // Every point of it is the tooltip's own, nothing else's.
    expect(await tooltip.evaluate(drawnOver), 'drawn over the tooltip').toEqual([]);
  });

  test('keeps a publisher\'s tooltip open while the pointer moves onto its links', async ({ page, isMobile }) => {
    test.skip(isMobile, 'a phone has no pointer to move');
    await open(page, '/publications/');
    const button = aboutButton(rowsWithTooltip(page).first());
    await button.scrollIntoViewIfNeeded();
    await button.hover();
    const tooltip = await tooltipOf(button);
    const link = tooltip.getByRole('link').first();
    await expect(link).toBeVisible();
    // From the button to the link the way a hand moves a mouse: through every point between.
    const from = await button.boundingBox();
    const to = await link.boundingBox();
    if (!from || !to) {
      throw new Error('the button or the link is not on screen');
    }
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 20 });
    await expect(tooltip).toBeVisible();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    // The link is what the pointer is on, there to be clicked.
    const onTop = await link.evaluate((element: Element) => {
      const box = element.getBoundingClientRect();
      const middle = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return element.contains(middle);
    });
    expect(onTop, 'the link under the pointer').toBe(true);
  });

  test('takes the keyboard into a tooltip\'s links, and back to its button with Escape', async ({
    page, isMobile, browserName,
  }) => {
    test.skip(isMobile, 'a phone has no keyboard to move with');
    await open(page, '/publications/');
    const row = rowsWithTooltip(page).first();
    const button = aboutButton(row);
    await row.getByRole('heading', { level: 2 }).getByRole('link').focus();
    await page.keyboard.press(tabKey(browserName));
    await expect(button).toBeFocused();
    const tooltip = await tooltipOf(button);
    await expect(tooltip).toBeVisible();
    // On into the tooltip: its first link, the tooltip still open.
    await page.keyboard.press(tabKey(browserName));
    await expect(tooltip.getByRole('link').first()).toBeFocused();
    await expect(tooltip).toBeVisible();
    // Escape closes it, and the keyboard is back on the button.
    await page.keyboard.press('Escape');
    await expect(tooltip).toBeHidden();
    await expect(button).toBeFocused();
  });

  test('opens a publisher\'s tooltip from the keyboard', async ({ page, isMobile, browserName }) => {
    test.skip(isMobile, 'a phone has no keyboard to move with');
    await open(page, '/publications/');
    // The first publication with a tooltip about its publisher, and its title's link.
    const row = rows(page).filter({ has: page.getByRole('button', { name: /^About / }) }).first();
    const about = row.getByRole('button', { name: /^About / });
    const title = row.getByRole('heading', { level: 2 }).getByRole('link');
    // Tab from the title, the link just before the button (Option+Tab in Safari on a Mac, whose
    // Tab skips links and buttons unless the system's keyboard navigation is on).
    await title.focus();
    await page.keyboard.press(tabKey(browserName));
    await expect(about).toBeFocused();
    await expect(about).toHaveAttribute('aria-expanded', 'true');
    const tooltip = await tooltipOf(about);
    await expect(tooltip).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(tooltip).toBeHidden();
  });

  test('keeps a tooltip the keyboard opened open while the mouse presses on it and its link', async ({
    page, isMobile, browserName,
  }) => {
    test.skip(isMobile, 'a phone has no keyboard to open it with');
    await open(page, '/publications/');
    const row = rowsWithTooltip(page).first();
    const button = aboutButton(row);
    await row.getByRole('heading', { level: 2 }).getByRole('link').focus();
    await page.keyboard.press(tabKey(browserName));
    await expect(button).toBeFocused();
    const tooltip = await tooltipOf(button);
    await expect(tooltip).toBeVisible();
    // A press on its text (to select a word, say): still open.
    const box = await tooltip.locator('.shared-tooltip-content').boundingBox();
    if (!box) {
      throw new Error('the tooltip is not on screen');
    }
    await page.mouse.click(box.x + 8, box.y + 8);
    await expect(tooltip).toBeVisible();
    // A click on its link reaches the link (kept here from opening the publisher's site).
    const link = tooltip.getByRole('link').first();
    await link.evaluate((element: HTMLElement) => {
      element.addEventListener('click', (event: Event) => {
        event.preventDefault();
        document.body.dataset.tooltipLinkClicked = 'yes';
      });
    });
    await link.click();
    await expect(page.locator('body')).toHaveAttribute('data-tooltip-link-clicked', 'yes');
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
