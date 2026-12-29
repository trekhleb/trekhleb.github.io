import type { Locator, Page } from '@playwright/test';

import {
  anySize, expect, holdPageData, hydrated, open, openBeforeScripts, reload, tabKey, test,
} from './fixtures';
import {
  boxesOf, countNextTo, expectJustBelowHeader, expectPlaceKeptOnReload, expectPlaceKeptOnResize,
  expectScrolledTo, outOfOrder, recordAttribute, recordLists, recordParamsLoaded, reloadInPlace,
  scrollLanded, scrollTo, sidewaysScroll,
} from './read';

// The publications page: its list, its two filters, which its address keeps, and the links to one
// publication.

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

const clearButton = (page: Page): Locator => page.getByRole('button', { name: 'Clear filters' });

// The filters in use, by what their dropdowns show, and that the list shows as many as they say.
const expectFilters = async (page: Page, type: string, publisher: string): Promise<void> => {
  const shown = (filter: Locator): Locator => filter.locator('option:checked');
  await expect(shown(byType(page)), 'the type').toHaveText(new RegExp(`^${type} \\(\\d+\\)$`));
  await expect(shown(byPublisher(page)), 'the publisher').toHaveText(new RegExp(`^${publisher} \\(\\d+\\)$`));
  const count = Number((await shown(byType(page)).innerText()).match(/\((\d+)\)$/)?.[1]);
  await expect(rows(page), 'the publications shown').toHaveCount(count);
};

test.describe('the publications page', () => {
  test('lists every publication, newest first, as many as beside the heading', async ({ page }) => {
    await open(page, '/publications/');
    const count = await rows(page).count();
    expect(count).toBeGreaterThan(50);
    expect(await countNextTo(page.locator('main'), 'Publications')).toBe(count);
    const dates = await rows(page).locator('time').evaluateAll((times: Element[]) => (
      times.map((time) => time.getAttribute('datetime') || '')
    ));
    expect(dates).toHaveLength(count);
    expect(outOfOrder(dates, Date.parse, 'down', String), 'newest first').toEqual([]);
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

  test('opens at the filters in its address, and keeps them on reload', async ({ page }) => {
    const address = '/publications/?type=Featured&publisher=HackerNews';
    await open(page, address);
    for (const visit of ['open', 'reload']) {
      if (visit === 'reload') {
        await reload(page);
      }
      await expectFilters(page, 'Featured', 'Hacker News');
      const count = await rows(page).count();
      expect(count, `publications after ${visit}`).toBeGreaterThan(1);
      const matching = rows(page)
        .filter({ has: page.getByText('Featured', { exact: true }) })
        .filter({ has: page.getByText('Hacker News', { exact: true }) });
      await expect(matching, `each of that type and publisher, after ${visit}`).toHaveCount(count);
      await expect(page, `the address after ${visit}`).toHaveURL(address);
    }
  });

  test('puts the filters in its address as the reader picks them, and takes them out with "All"', async ({ page }) => {
    await open(page, '/publications/');
    await byType(page).selectOption('Cited in research');
    await expect(page).toHaveURL('/publications/?type=ResearchCitation');
    await byPublisher(page).selectOption('IEEE');
    await expect(page).toHaveURL('/publications/?type=ResearchCitation&publisher=IEEE');
    await expectFilters(page, 'Cited in research', 'IEEE');
    await byType(page).selectOption('All');
    await expect(page).toHaveURL('/publications/?publisher=IEEE');
    await byPublisher(page).selectOption('All');
    await expect(page).toHaveURL('/publications/');
    await expectFilters(page, 'All', 'All');
  });

  test('goes back and forward through the filters picked', async ({ page }) => {
    await open(page, '/publications/');
    await byPublisher(page).selectOption('Hacker News');
    await byType(page).selectOption('Featured');
    await page.goBack();
    await expectFilters(page, 'All', 'Hacker News');
    await expect(page).toHaveURL('/publications/?publisher=HackerNews');
    await page.goBack();
    await expectFilters(page, 'All', 'All');
    await expect(clearButton(page)).toBeHidden();
    await page.goForward();
    await expectFilters(page, 'All', 'Hacker News');
    await page.goForward();
    await expectFilters(page, 'Featured', 'Hacker News');
  });

  test('comes back from another page to the list as it was: its filters, where the reader left it', async ({ page }) => {
    // Reached by a link: only then does its history entry have a key of its own, which the site's
    // router finds the reader's place by, and which picking a filter must keep.
    const loaded = recordParamsLoaded(page);
    const menu = page.getByRole('navigation', { name: 'Main navigation' });
    await open(page, '/blog/');
    await menu.getByRole('link', { name: 'Publications' }).click();
    await byType(page).selectOption('Authored');
    await expectFilters(page, 'Authored', 'All');
    const row = rows(page).nth(5);
    await row.evaluate(nearTheTop);
    await expect.poll(() => scrollLanded(page)).toBe(true);
    await menu.getByRole('link', { name: 'Blog' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Blog');
    await page.goBack();
    await expectFilters(page, 'Authored', 'All');
    await expect(row, 'back where the reader left the list').toBeInViewport();
    expect(loaded, 'loaded on the way back').toEqual([]);
  });

  // The bugs this guards against: the site's router knows one place per page, and took the reader
  // to the last one in every list; and a list filtered a frame too late took them along with a row.
  test('puts the reader back where they were in each list, on Back and on Forward', async ({ page }) => {
    await open(page, '/publications/');
    // Further down than the filtered list goes.
    await scrollTo(page, 9000);
    await byType(page).selectOption('Authored');
    await scrollTo(page, 1500);
    for (const time of ['once', 'twice']) {
      await page.goBack();
      await expectFilters(page, 'All', 'All');
      await test.step(`back, ${time}`, () => expectScrolledTo(page, 9000));
      await page.goForward();
      await expectFilters(page, 'Authored', 'All');
      await test.step(`forward, ${time}`, () => expectScrolledTo(page, 1500));
    }
  });

  // The bug this guards against: on Back, Chrome goes to the anchor that an address has.
  test('puts the reader back where they were in a list opened at one publication', async ({ page }) => {
    await open(page, '/publications/#techcrunch');
    await expect(page.locator('[id="techcrunch"]')).toBeFocused();
    await expect.poll(() => scrollLanded(page)).toBe(true);
    await scrollTo(page, 300);
    await byType(page).selectOption('Authored');
    await scrollTo(page, 1500);
    await page.goBack();
    await expectFilters(page, 'All', 'All');
    await expectScrolledTo(page, 300);
  });

  // The bug this guards against: the page starts from the whole list, and once filtered, it moved
  // away from the reader's place along with a row in view.
  test('leaves the reader where they are on a reload, near the end of the list too', async ({ page }) => {
    await open(page, '/publications/?type=Authored');
    await expectFilters(page, 'Authored', 'All');
    await expectPlaceKeptOnReload(page);
  });

  test('keeps the row the reader is at in view as the window gets narrower', async ({ page, isMobile, browserName }) => {
    test.skip(isMobile || browserName === 'webkit', 'a phone\'s window keeps its size, and Safari does not do this');
    await open(page, '/publications/');
    await expectPlaceKeptOnResize(page, rows(page));
  });

  // The bug this guards against: the site had not loaded the address gone back to, and the page
  // went blank.
  test('shows the list that the reader goes back to while the page is still loading', async ({ page }) => {
    await open(page, '/publications/');
    await byType(page).selectOption('Authored');
    await byType(page).selectOption('Featured');
    const releaseData = await holdPageData(page);
    await page.reload({ waitUntil: 'commit' });
    await page.waitForFunction(() => '___loader' in window);
    await page.evaluate(() => window.history.back());
    await expect(page).toHaveURL('/publications/?type=Authored');
    releaseData();
    await expectFilters(page, 'Authored', 'All');
  });

  // The bug this guards against: the filters were read from the next page's address, which has
  // none, and the whole list showed for as long as that page took to load.
  test('stays filtered on the way to a page that is not loaded yet', async ({ page }) => {
    await open(page, '/publications/?type=Authored');
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Blog' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Blog');
    await page.goBack();
    // After a reload, the site has no page loaded but this one.
    await reload(page);
    await expectFilters(page, 'Authored', 'All');
    const lists = await recordLists(page);
    await page.goForward();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Blog');
    expect(await lists(), 'the lists shown on the way').toHaveLength(1);
  });

  test('comes back from another site to its filters, with no step added to the history', async ({ page }) => {
    const address = '/publications/?type=Featured&publisher=HackerNews';
    await open(page, address);
    // After a reload, Safari puts the filters back in the dropdowns itself, before the scripts
    // start: the page must not take them for new picks.
    await reload(page);
    await page.goto('about:blank');
    await page.goBack({ waitUntil: 'networkidle' });
    await hydrated(page);
    await expectFilters(page, 'Featured', 'Hacker News');
    await expect(page).toHaveURL(address);
    // A step added here would have taken the place of the one ahead.
    await page.goForward();
    await expect(page).toHaveURL('about:blank');
  });

  test('takes up filters picked before its scripts have started', async ({ page }) => {
    await openBeforeScripts(page, '/publications/', async () => {
      await byType(page).selectOption('Featured');
      await byPublisher(page).selectOption('Hacker News');
      await expect(page, 'nothing runs yet').toHaveURL('/publications/');
    });
    await expect(page).toHaveURL(/\/publications\/\?type=Featured&publisher=HackerNews$/);
    await expectFilters(page, 'Featured', 'Hacker News');
  });

  test('shows every publication for a type and a publisher it does not know', anySize, async ({ page }) => {
    await open(page, '/publications/?type=nonsense&publisher=constructor');
    await expectFilters(page, 'All', 'All');
    await expect(clearButton(page)).toBeHidden();
  });

  test('says so when a type and a publisher have nothing in common, with the filters to clear', anySize, async ({ page }) => {
    await open(page, '/publications/?type=Authored&publisher=Wikipedia');
    await expect(page.getByText('No publications match the selected filters.')).toBeVisible();
    await expectFilters(page, 'Authored', 'Wikipedia');
    await clearButton(page).click();
    await expectFilters(page, 'All', 'All');
  });

  test('shows a button to clear the filters only while one is in use, and clears both with it', async ({ page, isMobile, browserName }) => {
    await open(page, '/publications/');
    await expect(clearButton(page)).toBeHidden();
    await byType(page).selectOption('Featured');
    await expect(clearButton(page)).toBeVisible();
    await byType(page).selectOption('All');
    await expect(clearButton(page)).toBeHidden();
    await byPublisher(page).selectOption('Hacker News');
    await byType(page).selectOption('Featured');
    if (isMobile) {
      await clearButton(page).tap();
    } else {
      await clearButton(page).press('Enter');
    }
    await expectFilters(page, 'All', 'All');
    await expect(clearButton(page)).toBeHidden();
    await expect(page).toHaveURL('/publications/');
    if (!isMobile) {
      // The keyboard, whose button is gone, goes on from the filters.
      await page.keyboard.press(tabKey(browserName));
      await expect(byType(page)).toBeFocused();
    }
    await page.goBack();
    await expectFilters(page, 'Featured', 'Hacker News');
  });

  test('lines "Clear filters" up with the filters on every screen, and never moves the list on a wide one', async ({ page, isMobile }) => {
    await open(page, '/publications/');
    const list = page.getByRole('main').getByRole('list').first();
    // The narrowest phones; an upright iPad, a small laptop and a desktop.
    for (const width of isMobile ? [360, 320] : [820, 1024, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await byPublisher(page).selectOption('All');
      const [listBefore] = await boxesOf(list);
      // The publisher's dropdown is as wide as the longest name in it, whichever is picked. One of
      // research papers leaves it the least room: their type's long name makes the other wide.
      await byPublisher(page).selectOption('ACM');
      const [type, label, publisher, clear, cross, listAfter] = await boxesOf(
        byType(page),
        page.getByText('Publisher:', { exact: true }),
        byPublisher(page),
        clearButton(page),
        clearButton(page).locator('svg'),
        list,
      );
      // The cross itself starts a fifth into its picture.
      const crossLeft = cross.left + cross.width / 5;

      if (width >= 1024) {
        // One line, the button as far from the publisher as the publisher is from the type.
        expect(publisher.top, `${width}px: both filters in one line`).toBeCloseTo(type.top, 0);
        expect(clear.top, `${width}px: the button in it`).toBeCloseTo(publisher.top, 0);
        expect(clear.height, `${width}px: the button as tall as they are`).toBeCloseTo(publisher.height, 0);
        const gaps = [label.left - type.right, crossLeft - publisher.right];
        expect(Math.abs(gaps[0] - gaps[1]), `${width}px: the same gap between all three (${gaps})`).toBeLessThan(3);
        expect(listAfter.top, `${width}px: the list, where it was`).toBeCloseTo(listBefore.top, 0);
      } else {
        // One under another: the dropdowns' edges in line, and the cross with the text in them
        // (after their border and padding, 17px), nearer to them than to the list.
        expect(publisher.left, `${width}px: the dropdowns' left edges`).toBeCloseTo(type.left, 0);
        expect(Math.abs(crossLeft - (publisher.left + 17)), `${width}px: the cross under their text`).toBeLessThan(3);
        const [above, below] = [clear.top - publisher.bottom, listAfter.top - clear.bottom];
        expect(above, `${width}px: the button under the dropdowns`).toBeGreaterThanOrEqual(0);
        expect(below, `${width}px: nearer to them than to the list`).toBeGreaterThan(above);
        expect(clear.right, `${width}px: no wider than the dropdown`).toBeLessThanOrEqual(publisher.right);
        expect(Math.round(clear.height), `${width}px: tall enough for a finger`).toBeGreaterThanOrEqual(40);
      }
      expect(clear.right, `${width}px: the button's right edge`).toBeLessThanOrEqual(width);
      expect(await sidewaysScroll(page), `${width}px: scrolls sideways by`).toBeLessThanOrEqual(0);
    }
  });

  test('shows the whole list again from the menu\'s "Publications", and the filtered one on Back', async ({ page }) => {
    const menuItem = page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Publications' });
    await open(page, '/publications/');
    await byType(page).selectOption('Authored');
    await expectFilters(page, 'Authored', 'All');
    await scrollTo(page, 900);
    // The click alone: Playwright's own scrolls the page first, as the menu sticks to its top.
    await menuItem.dispatchEvent('click');
    await expectFilters(page, 'All', 'All');
    await expect(page).toHaveURL('/publications/');
    await expectScrolledTo(page, 0);
    await expect(page.locator('#gatsby-announcer'), 'read out').toHaveText('Navigated to Publications');
    await page.goBack();
    await expectFilters(page, 'Authored', 'All');
    await expect(page).toHaveURL('/publications/?type=Authored');
    await expectScrolledTo(page, 900);
    await page.goForward();
    await expectFilters(page, 'All', 'All');
    await expect(page).toHaveURL('/publications/');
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

  test('leaves the filters the focus once a publication linked to is filtered out and back', async ({ page }) => {
    await open(page, '/publications/#techcrunch');
    const row = page.locator('[id="techcrunch"]');
    await expect(row).toBeFocused();
    await byType(page).focus();
    await byType(page).selectOption('Authored');
    await expect(row).toBeHidden();
    // Its anchor is gone from the address, which a reload would otherwise look for in the list.
    await expect(page).toHaveURL('/publications/?type=Authored');
    await byType(page).selectOption('All');
    await expect(row).toBeAttached();
    // (After a moment, so that a row that takes the focus a little later is seen doing so.)
    await page.waitForTimeout(300);
    await expect(byType(page)).toBeFocused();
    await expect(page).toHaveURL('/publications/');
  });
});
