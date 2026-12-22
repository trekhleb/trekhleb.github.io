import { expect, test } from './fixtures';
import {
  findLinkProblem, otherSites, productionURL, siteSections, sitemapPaths,
} from './site';

/*
  Every page the sitemap lists, in every browser and size of the tests: it opens without errors,
  tells search engines and link previews what it is, its links work, every picture it shows loads
  and shows, its code is coloured, and nothing makes a phone scroll sideways. The pages are split
  into parts that run side by side.
*/
const parts = 6;

// The one post whose section headings have no anchors: they are drawn by its own component.
const postsWithoutHeadingAnchors = ['/blog/2021/top-33-javascript-projects-on-github/'];

type PageSeen = {
  title: string,
  description: string,
  canonical: string,
  shareImage: string,
  mainHeadings: number,
  missingAnchors: string[],
  links: string[],
  pictures: string[],
  headFiles: string[],
  unsafeNewTabs: string[],
  codeBlocks: number,
  uncolouredCode: string[],
};

/*
  The pictures a page shows, read in the browser after scrolling through it and having each of them
  load as it goes, the way a reader's scrolling does (lazy ones too; not those that a clipping box,
  such as a carousel, holds out of sight): the site's own that did not load, or have not after
  10 s, and any that loaded yet never shows (a picture fades in once its script sees it load).
*/
type PicturesSeen = { broken: string[], loading: string[], hidden: string[] };
const readPictures = async (): Promise<PicturesSeen> => {
  const pause = (ms: number): Promise<void> => new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
  // Whether a box lies outside a clipping box. One with no size yet (still loading) is where it
  // starts.
  const isOutside = (box: DOMRect, clip: DOMRect): boolean => (box.width && box.height
    ? box.right <= clip.left || box.left >= clip.right
      || box.bottom <= clip.top || box.top >= clip.bottom
    : box.left < clip.left || box.left > clip.right
      || box.top < clip.top || box.top > clip.bottom);
  const isOnShow = (picture: HTMLImageElement): boolean => {
    const box = picture.getBoundingClientRect();
    for (let parent = picture.parentElement; parent; parent = parent.parentElement) {
      const style = window.getComputedStyle(parent);
      const clips = style.overflowX !== 'visible' || style.overflowY !== 'visible';
      if (clips && isOutside(box, parent.getBoundingClientRect())) {
        return false;
      }
    }
    return true;
  };
  const loaded = (picture: HTMLImageElement): Promise<unknown> => (picture.complete
    ? Promise.resolve()
    : new Promise((resolve) => {
      picture.addEventListener('load', resolve, { once: true });
      picture.addEventListener('error', resolve, { once: true });
      setTimeout(resolve, 10_000);
    }));
  const all = [...document.querySelectorAll<HTMLImageElement>('main img')]
    .filter((picture) => !picture.closest('noscript'));
  const { innerHeight } = window;
  const step = Math.round(innerHeight * 0.8);
  // Whether a picture is around the part of the page on screen.
  const isNear = (picture: HTMLImageElement): boolean => {
    const box = picture.getBoundingClientRect();
    return box.bottom >= -step && box.top <= innerHeight + step;
  };
  for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
    window.scrollTo(0, y);
    await pause(50);
    // The pictures on show around here, loaded before going on.
    const here = all.filter(isOnShow).filter(isNear);
    here.forEach((picture) => picture.setAttribute('loading', 'eager'));
    await Promise.all(here.map(loaded));
  }
  // Any on show the way down did not reach (a picture moved by another that loaded late).
  const pictures = all.filter(isOnShow);
  pictures.forEach((picture) => picture.setAttribute('loading', 'eager'));
  await Promise.all(pictures.map(loaded));
  // A loaded picture still transparent (a picture's blurred stand-in, made transparent once the
  // picture is in, is no fault). Given up to 5 s to fade in.
  const transparent = (): HTMLImageElement[] => pictures
    .filter((picture) => picture.complete && picture.naturalWidth > 0)
    .filter((picture) => !picture.matches('[data-placeholder-image]'))
    .filter((picture) => window.getComputedStyle(picture).opacity === '0');
  for (let waited = 0; waited < 5000 && transparent().length; waited += 250) {
    await pause(250);
  }
  window.scrollTo(0, 0);
  const address = (picture: HTMLImageElement): string => picture.currentSrc || picture.src;
  const isOwn = (picture: HTMLImageElement): boolean => (
    new URL(address(picture), window.location.href).origin === window.location.origin
  );
  return {
    broken: pictures.filter(isOwn)
      .filter((picture) => picture.complete && picture.naturalWidth === 0).map(address),
    loading: pictures.filter(isOwn).filter((picture) => !picture.complete).map(address),
    hidden: transparent().map(address),
  };
};

// A post's section headings that cannot be linked to (they have no anchor), in the browser.
const unlinkableHeadings = (): string[] => {
  const article = document.querySelector('main article') || document.querySelector('main');
  return [...(article?.querySelectorAll('h2, h3, h4') || [])]
    .filter((heading) => !heading.closest('nav, aside, footer'))
    .filter((heading) => !heading.id)
    .map((heading) => (heading.textContent || '').trim().slice(0, 60));
};

// How far the page scrolls sideways (more than the screen is wide), in the browser.
const sidewaysScroll = (): number => document.documentElement.scrollWidth - window.innerWidth;

// What a page shows, read in the browser.
const readPage = (): PageSeen => {
  const attribute = (selector: string, name: string): string => (
    document.querySelector(selector)?.getAttribute(name) || ''
  );
  const sources = (picture: Element): string[] => [
    picture.getAttribute('src') || '',
    ...(picture.getAttribute('srcset') || '').split(',').map((entry) => entry.trim().split(/\s+/)[0]),
  ];
  return {
    title: document.title,
    description: attribute('meta[name="description"]', 'content'),
    canonical: attribute('link[rel="canonical"]', 'href'),
    shareImage: attribute('meta[property="og:image"]', 'content'),
    mainHeadings: document.querySelectorAll('h1').length,
    // Links within the page ("#…") whose element is not there.
    missingAnchors: [...document.querySelectorAll('a[href^="#"]')]
      .map((link) => {
        const id = (link.getAttribute('href') || '').slice(1);
        // A malformed "%…" is kept as written: no element has it, so it shows as missing.
        try {
          return decodeURIComponent(id);
        } catch (error) {
          return id;
        }
      })
      .filter((id) => id && !document.getElementById(id))
      .map((id) => `#${id}`),
    links: [...document.querySelectorAll('a[href]')].map((link) => link.getAttribute('href') || ''),
    // The icons, the web app manifest and the preloaded font.
    headFiles: [...document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"], link[rel="manifest"], link[rel="preload"]')]
      .map((link) => link.getAttribute('href') || ''),
    // A link that opens a new tab must not hand that tab a way back into this page.
    unsafeNewTabs: [...document.querySelectorAll('a[target="_blank"]')]
      .filter((link) => !/noopener|noreferrer/.test(link.getAttribute('rel') || ''))
      .map((link) => link.getAttribute('href') || ''),
    pictures: [...document.querySelectorAll('img[src], img[srcset], source[srcset]')]
      .flatMap(sources)
      .filter((src) => src && !src.startsWith('data:')),
    codeBlocks: document.querySelectorAll('main pre').length,
    // Code blocks the colouring missed: any in a language other than plain text and a shell's
    // (a plain command in a shell may have nothing to colour).
    uncolouredCode: [...document.querySelectorAll('main pre[class*="language-"]')]
      .filter((block) => !/\blanguage-(text|shell|bash)\b/.test(block.className))
      .filter((block) => !block.querySelector('.token'))
      .map((block) => (block.textContent || '').trim().slice(0, 40)),
  };
};

Array.from({ length: parts }, (_, index: number) => index + 1).forEach((part: number) => {
  test(`every page of the sitemap works, part ${part} of ${parts}`, async ({
    page, request, isMobile, browserName,
  }) => {
    const allPaths = await sitemapPaths(request);
    const paths = allPaths.filter((path: string, index: number) => index % parts === part - 1);
    expect(paths.length, 'pages in this part').toBeGreaterThan(0);
    test.setTimeout(30_000 + paths.length * 10_000);
    // Links and pictures are the same in every browser: asked in desktop Chrome only.
    const checksLinks = browserName === 'chromium' && !isMobile;

    for (const path of paths) {
      await test.step(path, async () => {
        const response = await page.goto(path, { waitUntil: 'networkidle' });
        expect.soft(response?.status(), `${path} answers`).toBe(200);
        const seen = await page.evaluate(readPage);

        expect.soft(seen.title, `${path} has a title`).toMatch(/\S/);
        expect.soft(seen.description, `${path} has a description`).toMatch(/\S/);
        expect.soft(seen.canonical, `${path} names its canonical address`).toBe(`${productionURL}${path}`);
        expect.soft(seen.shareImage, `${path} has a picture for link previews`).toMatch(/^https:\/\//);
        expect.soft(seen.mainHeadings, `${path} has one main heading`).toBe(1);
        expect.soft(seen.missingAnchors, `${path}: links to parts of the page that are not there`).toEqual([]);
        // Every code block in a post gets its "Copy" button once the page's scripts run.
        const copyButtons = page.getByRole('main').getByRole('button', { name: 'Copy code to clipboard' });
        await expect.soft(copyButtons, `${path}: copy buttons for its code blocks`).toHaveCount(seen.codeBlocks);
        expect.soft(seen.uncolouredCode, `${path}: code blocks left uncoloured`).toEqual([]);

        // Every picture the page shows loads and shows.
        const pictures = await page.evaluate(readPictures);
        expect.soft(pictures.broken, `${path}: pictures that do not load`).toEqual([]);
        expect.soft(pictures.loading, `${path}: pictures still loading after 10 s`).toEqual([]);
        expect.soft(pictures.hidden, `${path}: pictures loaded but invisible`).toEqual([]);

        // A post: every section heading can be linked to.
        if (/^\/blog\/\d{4}\//.test(path) && !postsWithoutHeadingAnchors.includes(path)) {
          const headings = await page.evaluate(unlinkableHeadings);
          expect.soft(headings, `${path}: headings without an anchor`).toEqual([]);
        }

        if (isMobile) {
          // With every picture in (one that loads late may widen the page).
          const sideways = await page.evaluate(sidewaysScroll);
          expect.soft(sideways, `${path} scrolls sideways on a phone by (px)`).toBeLessThanOrEqual(1);
          // And on the narrowest phones the design allows for.
          const phoneSize = page.viewportSize();
          await page.setViewportSize({ width: 320, height: 640 });
          const narrow = await page.evaluate(sidewaysScroll);
          expect.soft(narrow, `${path} scrolls sideways at 320px by (px)`).toBeLessThanOrEqual(1);
          if (phoneSize) {
            await page.setViewportSize(phoneSize);
          }
        }
        if (!checksLinks) {
          return;
        }
        // The links and pictures, each asked once per test worker (the phone sees the same).
        // Absolute links to trekhleb.dev are asked of the site under test too, when their
        // top-level path is the site's own: one it lists pages under, or links to itself.
        const own = siteSections(allPaths);
        [...seen.links, ...seen.pictures]
          .filter((href: string) => href.startsWith('/') && !href.startsWith('//'))
          .map((href: string) => href.split('/')[1])
          // (The other repos' sites under trekhleb.dev are not this site's, whatever links there.)
          .filter((section: string) => !otherSites.includes(section))
          .forEach((section: string) => own.add(section));
        expect.soft(seen.unsafeNewTabs, `${path}: links to a new tab without rel="noopener"`).toEqual([]);
        const addresses = [...new Set([
          ...seen.links, ...seen.pictures, ...seen.headFiles, seen.shareImage.replace(productionURL, ''),
        ])].filter((href: string) => !href.startsWith('#'));
        // A few at a time, the way a browser asks a server.
        const problems: string[] = [];
        for (let start = 0; start < addresses.length; start += 6) {
          const found = await Promise.all(addresses.slice(start, start + 6).map((href: string) => (
            findLinkProblem(request, href, page.url(), own)
          )));
          problems.push(...found.filter((problem): problem is string => !!problem));
        }
        expect.soft(problems, `${path}: broken links and pictures`).toEqual([]);
      });
    }
  });
});
