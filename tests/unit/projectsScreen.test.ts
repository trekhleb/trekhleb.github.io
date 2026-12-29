// @vitest-environment jsdom
import React from 'react';
import {
  describe, expect, it, vi,
} from 'vitest';

import ProjectsScreen from '../../src/components/screens/ProjectsScreen';
import { Project, Projects } from '../../src/types/Project';
import {
  address, failOnReactErrors, pick, travel, visit,
} from './builtPage';

/*
  The projects page's sort and its address, in a browser (see builtPage.ts). What only a build has
  is stood in for: the page's frame, the head, and the projects' cards.
*/
vi.mock('../../src/components/layouts/PageLayout', () => ({
  default: ({ children }: { children: React.ReactNode }): React.ReactElement => (
    React.createElement('main', null, children)
  ),
}));
vi.mock('../../src/components/shared/SEO', () => ({ default: (): null => null }));
vi.mock('../../src/components/elements/ProjectsList', () => ({
  default: ({ projects }: { projects: Project[] }): React.ReactElement => (
    React.createElement('ol', null, projects.map(({ id }) => React.createElement('li', { key: id }, id)))
  ),
}));
// GitHub's numbers, which a build fetches afresh into projectStars.json: fixed ones here.
vi.mock('../../src/data/__generated__/projectStars.json', () => ({
  default: {
    'trekhleb/old': { stars: 7, updatedAt: '' },
    'trekhleb/middle': { stars: 7, updatedAt: '' },
  },
}));

const project = (id: string, startDate: string, achievementsNum: number): Project => ({
  id,
  startDate,
  gitHubRepo: { owner: 'trekhleb', repo: id },
  achievements: Array.from({ length: achievementsNum }, (_, index) => ({ id: `${id}-${index}`, title: id })),
});

// In the data's order, which is none of the sorts'. "old" and "middle" tie by stars, "middle" and
// "recent" by achievements.
const projects: Projects = {
  old: project('old', '2018-01-01', 3),
  recent: project('recent', '2026-01-01', 1),
  middle: project('middle', '2022-01-01', 1),
};
const newestFirst = ['recent', 'middle', 'old'];
const mostStarredFirst = ['middle', 'old', 'recent'];
const mostAchievementsFirst = ['old', 'recent', 'middle'];

const screen = React.createElement(ProjectsScreen, { projects });
const sorter = (): HTMLSelectElement => document.querySelector('select') as HTMLSelectElement;
const shown = (): string[] => [...document.querySelectorAll('li')].map((item) => item.textContent || '');

describe('the projects page\'s sort', () => {
  failOnReactErrors();

  it('is the newest first as the page is built, and without ?sort', () => {
    let built: string[] = [];
    visit(screen, '/projects/', () => { built = shown(); });
    expect(built).toEqual(newestFirst);
    expect(shown()).toEqual(newestFirst);
    expect(sorter().value).toBe('startDateDesc');
  });

  it('is the one its address asks for, which stays as it is', () => {
    visit(screen, '/projects/?sort=starsDesc');
    expect(shown()).toEqual(mostStarredFirst);
    expect(sorter().value).toBe('starsDesc');
    expect(address()).toBe('/projects/?sort=starsDesc');
  });

  it('is the newest first for a ?sort it does not know', () => {
    visit(screen, '/projects/?sort=nonsense');
    expect(shown()).toEqual(newestFirst);
    expect(sorter().value).toBe('startDateDesc');
  });

  // The bugs this guards against: a reload, and the way back from a project, opened the list there;
  // and so did Back to the list before, in Chrome, and not where the reader was in it.
  it('leaves the anchor of "Skip to content" out of its address, and of the one before', async () => {
    visit(screen, '/projects/#main');
    pick(sorter(), 'starsDesc');
    expect(address()).toBe('/projects/?sort=starsDesc');
    await travel('back');
    expect(address()).toBe('/projects/');
  });

  it('keeps the browser from scrolling along with a card as it moves', () => {
    visit(screen, '/projects/');
    pick(sorter(), 'starsDesc');
    expect(document.documentElement.style.overflowAnchor).toBe('none');
  });

  // The bug this guards against: Back changed the address, and the list stayed as it was.
  it('goes back and forward through the sorts picked, each with the list it had', async () => {
    visit(screen, '/projects/');
    pick(sorter(), 'starsDesc');
    expect(shown()).toEqual(mostStarredFirst);
    pick(sorter(), 'achievementsDesc');
    expect(shown()).toEqual(mostAchievementsFirst);
    await travel('back');
    expect(address()).toBe('/projects/?sort=starsDesc');
    expect(sorter().value).toBe('starsDesc');
    expect(shown()).toEqual(mostStarredFirst);
    await travel('back');
    expect(address()).toBe('/projects/');
    expect(sorter().value).toBe('startDateDesc');
    expect(shown()).toEqual(newestFirst);
    await travel('forward');
    await travel('forward');
    expect(address()).toBe('/projects/?sort=achievementsDesc');
    expect(sorter().value).toBe('achievementsDesc');
    expect(shown()).toEqual(mostAchievementsFirst);
  });

  it('is the one picked before its scripts have started', () => {
    visit(screen, '/projects/', () => { sorter().value = 'achievementsDesc'; });
    expect(address()).toBe('/projects/?sort=achievementsDesc');
    expect(shown()).toEqual(mostAchievementsFirst);
  });

  // Safari may put the sort back in the dropdown before the scripts start: that is no new pick.
  it('adds no step for Back when the browser puts back the sort the address has', () => {
    let steps = 0;
    visit(screen, '/projects/?sort=starsDesc', () => {
      sorter().value = 'starsDesc';
      steps = window.history.length;
    });
    expect(window.history.length).toBe(steps);
    expect(shown()).toEqual(mostStarredFirst);
  });
});
