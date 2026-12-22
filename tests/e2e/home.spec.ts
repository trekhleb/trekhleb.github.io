import {
  anySize, expect, open, test,
} from './fixtures';
import {
  AchievementCard, countNextTo, expectJustBelowHeader, parseNumber, projectsOutOfPlace,
  readAchievementCards, readPosts, readProjectCards, scrollLanded,
} from './read';

// A headline number above 100K is rounded to a thousand ("258K", ±500), a card's or a total's to
// a hundred ("257.9K", ±50): as far apart as two such numbers of the same count can be.
const headlineRounding = 550;

/*
  The home page sums up the rest of the site in numbers, and each number must agree with the
  pages it sums up: an employer may well check.
*/
test.describe('the home page', () => {
  test('counts the projects, their stars and the publications the way their pages do', async ({ page }) => {
    await open(page, '/projects/');
    const projects = await readProjectCards(page);
    const totalStars = (await page.locator('main').innerText()).match(/Total stars:\s*([\d.]+K?)/)?.[1];
    await open(page, '/publications/');
    const publications = await countNextTo(page.locator('main'), 'Publications');

    await open(page, '/');
    // "258K GitHub stars across all 28 projects".
    const stars = page.getByRole('list', { name: 'Highlights' }).getByRole('link', { name: /GitHub stars across all \d+ projects/ });
    const shown = (await stars.innerText()).replace(/\s+/g, ' ').match(/^([\d.]+K) GitHub stars across all (\d+) projects/);
    expect(shown, 'the stars highlight').toBeTruthy();
    const [, shownStars, shownProjects] = shown || [];
    expect(Number(shownProjects)).toBe(projects.length);
    expect(Math.abs(parseNumber(shownStars) - parseNumber(totalStars || ''))).toBeLessThanOrEqual(headlineRounding);
    // "All 28 projects" ("28 projects" on phones, where the words take less room).
    await expect(page.getByRole('link', { name: new RegExp(`^(All )?${projects.length} projects$`) })).toBeVisible();
    await expect(page.getByRole('link', { name: new RegExp(`^(All )?${publications} publications$`) })).toBeVisible();
  });

  test('shows a project\'s stars in its highlight as the project\'s card does', async ({ page }) => {
    await open(page, '/');
    // "197K GitHub stars on javascript-algorithms", linked to the project's repository.
    const highlight = page.getByRole('list', { name: 'Highlights' }).getByRole('link', { name: /GitHub stars on / });
    const repository = await highlight.getAttribute('href') || '';
    const shown = (await highlight.innerText()).replace(/\s+/g, ' ').match(/^([\d.]+K?) GitHub stars on/)?.[1] || '';
    await open(page, '/projects/');
    // The stars on the card that links to the same repository.
    const same = (href: string): boolean => href.replace(/\/$/, '') === repository.replace(/\/$/, '');
    const card = (await readProjectCards(page)).find((projectCard) => projectCard.links.some(same));
    expect(card, `the card of ${repository}`).toBeTruthy();
    expect(Math.abs(parseNumber(shown) - (card?.stars || 0))).toBeLessThanOrEqual(headlineRounding);
  });

  test('counts the Hacker News front pages and JavaScript Weekly issues the publications page links to', anySize, async ({ page }) => {
    await open(page, '/publications/');
    // Each publication's own link: its title's. A front page counts once per publication on it
    // (two posts on one day's front page are two), an issue once however many entries it has.
    const links = await page.getByRole('main').getByRole('listitem').and(page.locator('[id]'))
      .evaluateAll((rows: Element[]) => rows.map((row) => row.querySelector<HTMLAnchorElement>('h2 a')?.href || ''));
    const frontPages = links.filter((url: string) => url.startsWith('https://news.ycombinator.com/front'));
    const issues = new Set(links.map((url: string) => url.match(/javascriptweekly\.com\/issues\/(\d+)/)?.[1]).filter(Boolean));
    expect(frontPages.length).toBeGreaterThan(0);
    expect(issues.size).toBeGreaterThan(0);
    await open(page, '/');
    const highlights = (await page.getByRole('list', { name: 'Highlights' }).innerText()).replace(/\s+/g, ' ');
    expect(highlights).toContain(`${frontPages.length} Hacker News front pages`);
    expect(highlights).toContain(`${issues.size} JavaScript Weekly issues`);
  });

  test('shows the newest posts under "Latest writing", and links to all of them, counted', async ({ page }) => {
    const posts = await readPosts(page);
    await open(page, '/');
    const latest = page.getByRole('region', { name: 'Latest writing' });
    const titles = await latest.getByRole('article').getByRole('heading').allInnerTexts();
    expect(titles.length).toBeGreaterThan(0);
    const newest = posts.slice(0, titles.length).map((post) => post.title);
    expect(titles.map((title: string) => title.trim())).toEqual(newest);
    // "All 46 posts" ("46 posts" on phones).
    const all = latest.getByRole('link', { name: new RegExp(`^(All )?${posts.length} posts$`) });
    await all.click();
    await expect(page).toHaveURL(/\/blog\/$/);
  });

  test('counts "Used and cited by" from the cards on the project pages', anySize, async ({ page }) => {
    test.slow();
    await open(page, '/');
    const sectionText = (await page.getByRole('region', { name: 'Used and cited by' }).innerText()).replace(/\s+/g, ' ');
    // A number that would be zero is left out of the page, so a missing one is reported as such.
    const shown = (label: RegExp): number | undefined => {
      const match = sectionText.match(label);
      return match ? Number(match[1]) : undefined;
    };

    // Every card that shows its work used or cited, on every project page.
    await open(page, '/projects/');
    const pages = await page.getByRole('link', { name: /^Learn more about / }).evaluateAll(
      (links: Element[]) => links.map((link: Element) => link.getAttribute('href') || ''),
    );
    const cards: AchievementCard[] = [];
    for (const path of pages) {
      await page.goto(path);
      if (await page.getByRole('region', { name: 'Achievements' }).count()) {
        cards.push(...await readAchievementCards(page));
      }
    }
    const used = cards.filter((card) => card.use);
    const works = used.filter((card) => card.use?.kind !== 'Product');
    const countries = new Set(works.flatMap((card) => card.use?.countries || []));
    const products = used.filter((card) => card.use?.kind === 'Product' && !card.use.ended);
    expect(shown(/(\d+) papers, theses/), 'papers, theses, reports, courses and books').toBe(works.length);
    expect(shown(/(\d+) countries/), `the countries they come from: ${[...countries].join(', ')}`).toBe(countries.size);
    expect(shown(/(\d+) products/), 'products still running the code').toBe(products.length);
  });

  test('opens a "Featured in" publication from its logo, in view and in focus', async ({ page }) => {
    await open(page, '/');
    const logo = page.getByRole('list', { name: 'Highlights' }).locator('a[href^="/publications/#"]').first();
    const href = await logo.getAttribute('href') || '';
    await logo.click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
    const row = page.locator(`[id="${href.split('#')[1]}"]`);
    await expect(row).toBeFocused();
    await expect(row).toBeInViewport();
    await expect.poll(() => scrollLanded(page)).toBe(true);
    await expectJustBelowHeader(row);
  });

  test('opens a "Used and cited by" card on its project page, in view and in focus', async ({ page }) => {
    await open(page, '/');
    const link = page.getByRole('region', { name: 'Used and cited by' }).getByRole('listitem').getByRole('link').first();
    const target = new URL(await link.getAttribute('href') || '', page.url());
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${target.pathname}${target.hash}$`));
    const card = page.locator(`[id="${target.hash.slice(1)}"]`);
    await expect(card).toBeFocused();
    await expect(card).toBeInViewport();
    await expect.poll(() => scrollLanded(page)).toBe(true);
    await expectJustBelowHeader(card);
  });

  test('links "Projects by stars" to the projects, most starred first', async ({ page }) => {
    await open(page, '/');
    await page.getByRole('link', { name: /GitHub stars across all \d+ projects/ }).click();
    await expect(page).toHaveURL(/\/projects\/\?sort=starsDesc$/);
    await expect(page.getByRole('combobox', { name: 'Sort by: projects' })).toHaveValue('starsDesc');
    await expect.poll(() => projectsOutOfPlace(page, (card) => card.stars), 'every project, most starred first').toEqual([]);
    await expect(page).toHaveURL(/\/projects\/\?sort=starsDesc$/);
  });

  test('features projects that the projects page lists', async ({ page }) => {
    await open(page, '/projects/');
    const names = (await readProjectCards(page)).map((card) => card.name);
    await open(page, '/');
    const featured = await page.getByRole('region', { name: 'Featured projects' }).getByRole('heading', { level: 3 }).allInnerTexts();
    expect(featured.length).toBeGreaterThan(0);
    const unknown = featured.map((name: string) => name.trim())
      .filter((name: string) => !names.includes(name));
    expect(unknown).toEqual([]);
  });
});
