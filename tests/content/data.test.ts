import path from 'path';
import { describe, expect, it } from 'vitest';

import { Achievement } from '../../src/types/Achievement';
import { Link } from '../../src/types/Link';
import { Project } from '../../src/types/Project';
import { Publication, PublicationTag } from '../../src/types/Publication';
import {
  findAchievementAnchorProblems, findAchievementDateProblems, getGitHubProjectStats,
  projectMapToArray,
} from '../../src/utils/project';
import { resolveHighlights } from '../../src/utils/profile';
import { findPublicationAnchorProblems, getHighlightLogoReferences } from '../../src/utils/publication';
import { findUsedByProblems, getUsedByReferences, resolveUsedByStats } from '../../src/utils/usedBy';
import { profile } from '../../src/data/profile';
import { projects } from '../../src/data/projects';
import { publications } from '../../src/data/publications';
import { publishers } from '../../src/data/publishers';
import { socialLinks } from '../../src/data/socialLinks';
import { usedByEntities, usedByStats } from '../../src/data/usedBy';
import { knownAddresses, listFiles, repoRoot } from './files';

// The site's data as it is: what the build checks, and what would break a page without failing it.
// Each test lists every problem it finds, not just the first.

const isDate = (date: string | undefined): boolean => !!date && /^\d{4}(-\d{2}(-\d{2})?)?$/.test(date);

// A well-formed address to link to: a page of the site (/...), or a web address.
const isAddress = (url: string | null | undefined): boolean => {
  if (!url || /\s/.test(url)) {
    return false;
  }
  // A page of the site: a path from its root (not "//host/…", which names another host).
  if (url.startsWith('/')) {
    return !url.startsWith('//');
  }
  try {
    return ['https:', 'http:'].includes(new URL(url).protocol);
  } catch (e) {
    return false;
  }
};

const projectList: Project[] = projectMapToArray(projects);

describe('the build\'s own checks', () => {
  // gatsby-node.ts runs the same functions and fails the build on any problem: these find it in
  // seconds, before the build (most of an hour on CI) gets to it.
  it('finds no broken anchor: every achievement and publication link lands on its card', () => {
    const usedByLinks = getUsedByReferences(usedByEntities);
    const logoLinks = getHighlightLogoReferences(profile);
    expect(findAchievementAnchorProblems(projects, usedByLinks)).toEqual([]);
    expect(findPublicationAnchorProblems(publications, logoLinks)).toEqual([]);
  });

  it('finds nothing wrong with the "Used and cited by" tags and labels', () => {
    expect(findUsedByProblems(usedByStats, projects)).toEqual([]);
  });

  it('finds no achievement date the project pages would sort out of place', () => {
    expect(findAchievementDateProblems(projects)).toEqual([]);
  });
});

describe('pictures', () => {
  // Every picture the data names (a `srcPath`), and where: the site finds a picture by its exact
  // path under src/images, letter case included, and shows nothing for one it cannot find.
  type Named = { where: string, srcPath: string };
  const named = (value: unknown, where: string): Named[] => {
    if (Array.isArray(value)) {
      return value.flatMap((item: unknown, index: number) => named(item, `${where}[${index}]`));
    }
    if (value && typeof value === 'object') {
      return Object.entries(value).flatMap(([key, item]: [string, unknown]) => (
        key === 'srcPath' && typeof item === 'string' ? [{ where, srcPath: item }] : named(item, `${where}.${key}`)
      ));
    }
    return [];
  };
  const pictures = [
    ...named(projects, 'projects'), ...named(publishers, 'publishers'), ...named(profile, 'profile'),
  ];
  const imagesDir = path.join(repoRoot, 'src/images');
  const files = new Set(listFiles(imagesDir).map((file: string) => path.relative(imagesDir, file).split(path.sep).join('/')));

  it('finds the pictures the data names', () => {
    expect(pictures.length).toBeGreaterThan(100);
  });

  it('names only pictures the build can process (PNG, JPEG, WebP, AVIF, TIFF)', () => {
    // A GIF or SVG would show nothing: the site shows what Sharp makes of each picture.
    const other = pictures
      .filter((picture: Named) => !/\.(png|jpe?g|webp|avif|tiff?)$/i.test(picture.srcPath))
      .map((picture: Named) => `${picture.where}: ${picture.srcPath}`);
    expect(other).toEqual([]);
  });

  it('has every picture the data names, at exactly that path', () => {
    const missing = pictures
      .filter((picture: Named) => !files.has(picture.srcPath))
      .map((picture: Named) => `${picture.where}: src/images/${picture.srcPath}`);
    expect(missing).toEqual([]);
  });
});

describe('projects', () => {
  it('gives every project the id it is listed under: its page\'s address', () => {
    const wrong = Object.keys(projects).filter((key: string) => projects[key].id !== key);
    expect(wrong).toEqual([]);
  });

  it('has the stars of every project with a GitHub repository (src/data/__generated__/projectStars.json)', () => {
    // A project missing there shows no stars, and drops out of the total, without an error. (One
    // in it with 0 stars, a new repository's, is fine.)
    const starless = projectList
      .filter((project: Project) => project.gitHubRepo)
      .filter((project: Project) => getGitHubProjectStats(project) === null)
      .map((project: Project) => project.id);
    expect(starless, 'run `npm run fetch-stars`').toEqual([]);
  });

  it('writes every address that must keep working as a path from the site\'s root', () => {
    // The browser tests ask only the lines that start with "/" (tests/e2e/site.ts).
    expect(knownAddresses.filter((address: string) => !address.startsWith('/'))).toEqual([]);
  });

  it('lists every project\'s page among the addresses that must keep working (tests/e2e/known-urls.txt)', () => {
    const unlisted = projectList.map((project: Project) => `/projects/${project.id}/`)
      .filter((url: string) => !knownAddresses.includes(url));
    expect(unlisted, 'add these to tests/e2e/known-urls.txt').toEqual([]);
  });

  it('gives every project a name, a summary, a cover and a start date', () => {
    const problems = projectList.flatMap((project: Project): string[] => [
      project.name ? '' : `${project.id}: no name`,
      project.summary?.length ? '' : `${project.id}: no summary`,
      project.cover?.srcPath ? '' : `${project.id}: no cover`,
      // The projects page sorts by it ("Newest").
      /^\d{4}-\d{2}-\d{2}$/.test(project.startDate || '') ? '' : `${project.id}: start date "${project.startDate}"`,
      !project.endDate || (/^\d{4}-\d{2}-\d{2}$/.test(project.endDate) && project.endDate >= (project.startDate || ''))
        ? '' : `${project.id}: end date "${project.endDate}"`,
    ]).filter(Boolean);
    expect(problems).toEqual([]);
  });

  it('gives each featured project a place of its own, and features none that is archived (the home page would skip it)', () => {
    const featured = projectList.filter((project: Project) => typeof project.featured === 'number');
    const archived = featured.filter((project: Project) => project.archived);
    expect(archived.map((project: Project) => project.id), 'archived, yet featured').toEqual([]);
    const sharesItsPlace = (project: Project): boolean => featured
      .some((other: Project) => other !== project && other.featured === project.featured);
    const sharing = featured
      .filter(sharesItsPlace)
      .map((project: Project) => `${project.id}: featured ${project.featured}`);
    expect(sharing, 'featured places used twice').toEqual([]);
  });

  it('gives every achievement a title, and a well-formed link if it has one', () => {
    const problems = projectList.flatMap((project: Project) => (project.achievements || [])
      .flatMap((achievement: Achievement): string[] => {
        const card = `projects/${project.id}/#${achievement.id}`;
        return [
          achievement.title?.trim() ? '' : `${card}: no title`,
          !achievement.link || isAddress(achievement.link.url) ? '' : `${card}: link "${achievement.link.url}"`,
        ];
      }))
      .filter(Boolean);
    expect(problems).toEqual([]);
  });

  it('has well-formed links', () => {
    const problems = projectList.flatMap((project: Project) => (
      [project.srcURL, project.demoURL, ...(project.links || [])]
        .filter((link): link is Link => !!link && !isAddress(link.url))
        .map((link: Link) => `${project.id}: link "${link.url}"`)
    ));
    expect(problems).toEqual([]);
  });
});

describe('publications', () => {
  const tags = Object.values(PublicationTag) as string[];

  it('gives every publication a title, a date, a type and a well-formed link', () => {
    const problems = publications.flatMap((publication: Publication): string[] => {
      const where = `publications/#${publication.id}`;
      return [
        publication.title?.trim() ? '' : `${where}: no title`,
        isDate(publication.date) ? '' : `${where}: date "${publication.date}"`,
        tags.includes(publication.tag) ? '' : `${where}: type "${publication.tag}"`,
        isAddress(publication.link?.url) ? '' : `${where}: link "${publication.link?.url}"`,
      ];
    }).filter(Boolean);
    expect(problems).toEqual([]);
  });
});

describe('the home page', () => {
  // The logos' publications are the build's own check (above).
  it('shows every highlight with its caption (one that lacks data is left out)', () => {
    const problems = (profile.highlights || []).flatMap((source, index): string[] => {
      const name = `highlight ${index + 1} ("${source.heading || source.label}")`;
      const [shown] = resolveHighlights({ highlights: [source] }, projects, publications);
      if (!shown) {
        return [`${name} is left out`];
      }
      return !source.label || shown.label ? [] : [`${name} lost its caption`];
    });
    expect(problems).toEqual([]);
  });

  it('shows every "Used and cited by" number (one that counts zero would be left out)', () => {
    const shown = resolveUsedByStats(usedByStats, projects).map((stat) => stat.label);
    expect(shown).toEqual(usedByStats.map((stat) => stat.label));
  });

  it('has well-formed links', () => {
    const highlightLinks = (profile.highlights || []).map((highlight) => highlight.link);
    const links = [...highlightLinks, ...socialLinks];
    const problems = links
      .filter((link): link is Link => !!link && !isAddress(link.url))
      .map((link: Link) => `link "${link.url}"`);
    expect(problems).toEqual([]);
  });
});
