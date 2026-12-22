import {
  describe, expect, it, vi,
} from 'vitest';

import { Achievement } from '../../src/types/Achievement';
import { Project, Projects } from '../../src/types/Project';
import {
  findAchievementAnchorProblems,
  findAchievementDateProblems,
  getAchievementsStats,
  getGitHubProjectID,
  getGitHubProjectStars,
  getGitHubProjectStats,
  getProjectAchievementLink,
  getProjectAchievementsLink,
  getProjectLink,
  getTotalGetHubProjectStars,
  projectMapToArray,
  selectFeaturedProjects,
  sortAchievements,
} from '../../src/utils/project';

// GitHub's numbers, which a build fetches afresh into projectStars.json: fixed ones here.
vi.mock('../../src/data/__generated__/projectStars.json', () => ({
  default: {
    'trekhleb/big': {
      stars: 196760, forks: 30935, contributors: 210, translations: 18, updatedAt: '',
    },
    'trekhleb/medium': { stars: 24878, forks: 4171, updatedAt: '' },
    'trekhleb/small': { stars: 2268, updatedAt: '' },
    'trekhleb/none': { stars: 0, updatedAt: '' },
  },
}));

const card = (id: string, date?: string, used = false): Achievement => ({
  id,
  title: id,
  date,
  use: used ? { kind: 'research', countries: [] } : undefined,
});

const ids = (cards: Achievement[]): string => cards.map((achievement) => achievement.id).join(' ');

const onGitHub = (repo: string, extra: Partial<Project> = {}): Project => ({
  id: repo, gitHubRepo: { owner: 'trekhleb', repo }, ...extra,
});

describe('sortAchievements', () => {
  // 'y' is dated by its year only, 'u' shows the work used, 'none' has no date.
  const cards = (): Achievement[] => [
    card('b', '2019-03-01'), card('none'), card('a', '2018-05-23'), card('y', '2018'),
    card('u', '2018-06-01', true),
  ];

  it('puts the oldest first, a year as its end, and an undated card last', () => {
    expect(ids(sortAchievements(cards(), 'oldest'))).toBe('a u y b none');
  });

  it('puts the newest first, an undated card still last', () => {
    expect(ids(sortAchievements(cards(), 'newest'))).toBe('b y u a none');
  });

  it('puts the used and cited cards first, each group newest first', () => {
    expect(ids(sortAchievements(cards(), 'usedFirst'))).toBe('u b y a none');
  });

  it('keeps the data\'s order for cards that tie', () => {
    const tied = [card('x', '2020-01-01'), card('w', '2020-01-01')];
    expect(ids(sortAchievements(tied, 'newest'))).toBe('x w');
    expect(ids(sortAchievements(tied, 'oldest'))).toBe('x w');
  });

  it('gives a sorted copy, leaving the list it is given alone', () => {
    const list = cards();
    sortAchievements(list, 'oldest');
    expect(ids(list)).toBe('b none a y u');
  });
});

describe('findAchievementDateProblems', () => {
  it('accepts a zero-padded year, month or day, and flags anything else', () => {
    const fixture = {
      demo: {
        id: 'demo',
        achievements: [
          card('day', '2020-07-02'), card('month', '2020-07'), card('year', '2020'),
          card('unpadded', '2020-7-2'),
          { ...card('ended'), use: { kind: 'software', countries: [], until: '21-01' } },
        ],
      },
    } as unknown as Projects;
    const problems = findAchievementDateProblems(fixture);
    expect(problems).toHaveLength(2);
    expect(problems[0]).toMatch(/#unpadded: '2020-7-2'/);
    expect(problems[1]).toMatch(/#ended: '21-01'/);
  });
});

describe('GitHub numbers', () => {
  it('names a project\'s repo, when it has one', () => {
    expect(getGitHubProjectID(onGitHub('small'))).toBe('trekhleb/small');
    expect(getGitHubProjectID({ id: 'x' })).toBe(null);
    expect(getGitHubProjectID({ id: 'x', gitHubRepo: { owner: 'trekhleb', repo: '' } })).toBe(null);
  });

  it('gives a repo\'s stars and other numbers', () => {
    expect(getGitHubProjectStars(onGitHub('medium'))).toBe(24878);
    expect(getGitHubProjectStats(onGitHub('medium'))).toEqual({ stars: 24878, forks: 4171, updatedAt: '' });
  });

  it('gives null for a repo without numbers, or without stars', () => {
    expect(getGitHubProjectStars(onGitHub('no-such-repo'))).toBe(null);
    expect(getGitHubProjectStats(onGitHub('no-such-repo'))).toBe(null);
    expect(getGitHubProjectStars(onGitHub('none'))).toBe(null);
    expect(getGitHubProjectStars({ id: 'x' })).toBe(null);
  });

  it('adds up the stars of all projects, counting a project without numbers as none', () => {
    const fixture: Projects = { a: onGitHub('medium'), b: onGitHub('small'), c: { id: 'c' } };
    expect(getTotalGetHubProjectStars(fixture)).toBe(24878 + 2268);
  });
});

describe('projectMapToArray', () => {
  it('lists the projects in the data\'s order, each with its key as its id', () => {
    const list = projectMapToArray({ first: { id: 'stale' }, second: { id: 'second' } });
    expect(list.map((project: Project) => project.id)).toEqual(['first', 'second']);
  });
});

describe('getAchievementsStats', () => {
  it('counts the achievements and the projects they come from', () => {
    const fixture = {
      a: { id: 'a', achievements: [card('x'), card('y')] },
      b: { id: 'b', achievements: [] },
      c: { id: 'c', achievements: [card('z')] },
      d: { id: 'd' },
    } as Projects;
    expect(getAchievementsStats(fixture)).toEqual({
      achievementsNum: 3, projectsWithAchievementsNum: 2, projectsNum: 4,
    });
  });
});

describe('project links', () => {
  it('links to a project page, its achievements, and one achievement\'s card', () => {
    expect(getProjectLink('learn-python').url).toBe('/projects/learn-python/');
    expect(getProjectAchievementsLink('learn-python').url).toBe('/projects/learn-python#achievements');
    expect(getProjectAchievementLink('learn-python', 'pycoders-449').url).toBe('/projects/learn-python/#pycoders-449');
  });
});

describe('selectFeaturedProjects', () => {
  it('takes the flagged projects in their flags\' order, never an archived one', () => {
    const fixture: Projects = {
      a: { id: 'a', featured: 2 },
      b: { id: 'b', featured: 1 },
      c: { id: 'c' },
      d: { id: 'd', featured: 3, archived: true },
    };
    expect(selectFeaturedProjects(fixture).map((project: Project) => project.id)).toEqual(['b', 'a']);
    expect(selectFeaturedProjects(fixture, 1).map((project: Project) => project.id)).toEqual(['b']);
  });

  it('without flags, takes the most starred, then the newest, each once', () => {
    const fixture: Projects = {
      big: onGitHub('big', { startDate: '2018-03-24' }),
      medium: onGitHub('medium', { startDate: '2018-11-05' }),
      small: onGitHub('small', { startDate: '2019-08-26' }),
      old: { id: 'old', startDate: '2015-01-01' },
      archived: onGitHub('none', { startDate: '2026-01-01', archived: true }),
      newest: { id: 'newest', startDate: '2025-01-01' },
    };
    // Two of three by stars (half, rounded up), then the newest of the rest; never the archived.
    expect(selectFeaturedProjects(fixture, 3).map((project: Project) => project.id))
      .toEqual(['big', 'medium', 'newest']);
  });
});

describe('findAchievementAnchorProblems', () => {
  const fixture = {
    demo: { id: 'demo', achievements: [card('techcrunch'), card('about'), card('techcrunch'), card('Bad')] },
    other: { id: 'other', achievements: [card('techcrunch')] },
  } as Projects;

  it('flags an id the project page uses, one shared within a project, and a malformed one', () => {
    const problems = findAchievementAnchorProblems(fixture);
    expect(problems).toHaveLength(3);
    expect(problems[0]).toMatch(/^demo\/#about .*the page already uses this id/);
    expect(problems[1]).toMatch(/^demo\/#techcrunch .*another item on the page has this id/);
    expect(problems[2]).toMatch(/^demo\/#Bad .*not a lowercase slug/);
  });

  it('flags a link to a card that is not there, but not one to a card of another project', () => {
    const problems = findAchievementAnchorProblems(fixture, [
      { project: 'other', id: 'techcrunch', from: 'the home page' },
      { project: 'other', id: 'about', from: 'the home page' },
      { project: 'gone', id: 'techcrunch', from: 'the home page' },
    ]);
    expect(problems.slice(3)).toEqual([
      'the home page links to other/#about, which is not an achievement',
      'the home page links to gone/#techcrunch, which is not an achievement',
    ]);
  });
});
