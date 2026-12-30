import fs from 'fs';
import { join } from 'path';
import type { APIRequestContext, APIResponse } from '@playwright/test';

/*
  The site under test, seen from outside, the way a visitor or a search engine sees it: its
  addresses, what they answer and the pages they show. Nothing here knows how the site is built,
  so the same tests hold for any rewrite of it. Where the site is: playwright.config.ts.
*/

// Where the site lives: its canonical addresses and sitemap point there.
export const productionURL = 'https://trekhleb.dev';

/*
  Other repos of mine, served by GitHub Pages under trekhleb.dev/<name>/ beside this site: the
  site must never build a page at one of these paths, which would hide the other site.
*/
export const otherSites = [
  'angular-library-seed', 'bible-cross-references', 'cali-vibe', 'covid-19', 'giphygram',
  'homemade-gpt-js', 'homemade-gpt-js-weights', 'jobs-radar-web-snapshot', 'js-image-carver',
  'links-detector', 'machine-learning-experiments', 'micrograd-ts', 'okso-app',
  'self-parking-car-evolution', 'use-position', 'yesbrainer',
];

// Every address in known-urls.txt: the ones that must keep working.
export const knownPaths: string[] = fs.readFileSync(join(__dirname, 'known-urls.txt'), 'utf8')
  .split('\n')
  .map((line: string) => line.trim())
  .filter((line: string) => line.startsWith('/'));

// Every post with an embedded YouTube player, from its source (src/posts/<year>/<folder>/index.md
// or .mdx, published at /blog/<year>/<folder>/): its path, and each player's address in order.
export type PostVideos = { path: string, videos: string[] };
export const postsWithVideos = (): PostVideos[] => {
  const posts = join(__dirname, '..', '..', 'src', 'posts');
  const folders = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
  return folders(posts).flatMap((year) => folders(join(posts, year)).map((folder) => {
    const source = ['index.mdx', 'index.md']
      .map((name) => join(posts, year, folder, name))
      .find((file) => fs.existsSync(file));
    const text = source ? fs.readFileSync(source, 'utf8') : '';
    const videos = [...text.matchAll(/<iframe[^>]*\ssrc="(https:\/\/www\.youtube(?:-nocookie)?\.com\/embed\/[^"]+)"/g)]
      .map(([, address]) => address);
    return { path: `/blog/${year}/${folder}/`, videos };
  })).filter((post) => post.videos.length);
};

const locs = (xml: string): string[] => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url);

// The pages the sitemap lists, as paths ('/', '/projects/', '/blog/2018/…/').
export const sitemapPaths = async (request: APIRequestContext): Promise<string[]> => {
  const index = await (await request.get('/sitemap-index.xml')).text();
  const sitemaps = await Promise.all(locs(index).map(async (sitemapURL: string) => (
    (await request.get(new URL(sitemapURL).pathname)).text()
  )));
  return sitemaps.flatMap(locs).map((url: string) => new URL(url).pathname);
};

/*
  The pages kept from search engines, besides the 404: they are shown once the newsletter form is
  sent, so a searcher landing there would read about a subscription never made. They say "noindex"
  and are not in the sitemap. The page with the form, /subscribe/, is there to be found.
*/
export const hiddenPages = ['/subscribe/confirm/', '/subscribe/thanks/'];

// Every page of the site but the 404, as paths: the ones the sitemap lists and the hidden ones.
export const allPagePaths = async (request: APIRequestContext): Promise<string[]> => (
  [...new Set([...await sitemapPaths(request), ...hiddenPages])]
);

// The top-level paths the site serves ('', 'blog', 'projects', …), from its pages.
export const siteSections = (paths: string[]): Set<string> => new Set(
  paths.map((path: string) => path.split('/')[1]),
);

type Answer = { status: number, ids?: Set<string> };
const answers = new Map<string, Promise<Answer>>();

// What a path answers (following redirects), and the ids on it when it is a page. Asked once per
// test worker; a request that fails is forgotten, so the next test asks again.
const ask = (request: APIRequestContext, path: string, withIDs: boolean): Promise<Answer> => {
  const key = `${withIDs ? 'GET' : 'HEAD'} ${path}`;
  if (!answers.has(key)) {
    const send = (): Promise<APIResponse> => (withIDs ? request.get(path) : request.head(path));
    const answer = (async (): Promise<Answer> => {
      // A server that drops a connection under load gets a second chance.
      const response = await send().catch(send);
      if (!withIDs) {
        return { status: response.status() };
      }
      const html = await response.text();
      return {
        status: response.status(),
        ids: new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id)),
      };
    })();
    answers.set(key, answer);
    answer.catch(() => answers.delete(key));
  }
  return answers.get(key) as Promise<Answer>;
};

/*
  What is wrong with a link or a picture's address on a page: null when it works. Only addresses
  on this site are asked: on the server under test, or on trekhleb.dev under a top-level path the
  site serves (`sections`); not other repos' sites or other hosts. A link with a #anchor must also
  land on an element with that id in the page as it is served.
*/
export const findLinkProblem = async (
  request: APIRequestContext,
  href: string,
  pageURL: string,
  sections: Set<string>,
): Promise<string | null> => {
  let url: URL;
  try {
    url = new URL(href, pageURL);
  } catch (e) {
    return `${href}: not an address`;
  }
  const site = new URL(pageURL).origin;
  const section = url.pathname.split('/')[1];
  const onProduction = url.origin === productionURL && sections.has(section);
  // Another repo's site under the domain is not asked, even when the tests run on trekhleb.dev
  // itself: its addresses and #/… routes are its own.
  if (!['http:', 'https:'].includes(url.protocol) || otherSites.includes(section)
    || (url.origin !== site && !onProduction)) {
    return null;
  }
  let anchor: string;
  try {
    anchor = decodeURIComponent(url.hash.slice(1));
  } catch (e) {
    return `${href}: a malformed anchor`;
  }
  const answer = await ask(request, url.pathname + url.search, !!anchor);
  if (answer.status !== 200) {
    return `${href}: answers ${answer.status}`;
  }
  if (anchor && !answer.ids?.has(anchor)) {
    return `${href}: the page has no #${anchor}`;
  }
  return null;
};
