// @vitest-environment jsdom
import React from 'react';
import {
  describe, expect, it, vi,
} from 'vitest';
import { act } from 'react-dom/test-utils';

import PublicationsScreen from '../../src/components/screens/PublicationsScreen';
import { Publication, PublicationTag, Publisher } from '../../src/types/Publication';
import {
  address, failOnReactErrors, pick, routerDraws, travel, visit,
} from './builtPage';

/*
  The publications page's filters and its address, in a browser (see builtPage.ts). What only a
  build has is stood in for: the page's frame, the head, the publishers' logos and the site's links.
*/
vi.mock('../../src/components/layouts/PageLayout', () => ({
  default: ({ children }: { children: React.ReactNode }): React.ReactElement => (
    React.createElement('main', null, children)
  ),
}));
vi.mock('../../src/components/shared/SEO', () => ({ default: (): null => null }));
vi.mock('../../src/components/shared/Publisher', () => ({
  default: ({ publisher }: { publisher: string }): React.ReactElement => React.createElement('b', null, publisher),
}));
vi.mock('../../src/components/shared/HyperLink', () => ({
  default: (props: { link?: { url?: string }, children?: React.ReactNode }): React.ReactElement => (
    React.createElement('a', { href: props.link?.url }, props.children)
  ),
}));

const publication = (id: string, publisher: Publisher, tag: PublicationTag): Publication => ({
  id, title: `Title of ${id}`, summary: [], link: { url: `https://example.com/${id}` }, date: '2026-01-01', publisher, tag,
});
const publications: Publication[] = [
  publication('news-1', Publisher.HackerNews, PublicationTag.Featured),
  publication('news-2', Publisher.HackerNews, PublicationTag.Featured),
  publication('news-3', Publisher.HackerNews, PublicationTag.Coverage),
  publication('noon-1', Publisher.HackerNoon, PublicationTag.Authored),
  publication('acm-1', Publisher.ACM, PublicationTag.ResearchCitation),
];
const everyID = publications.map(({ id }) => id);

const screen = React.createElement(PublicationsScreen, { publications });

const shownIDs = (): string[] => [...document.querySelectorAll('main li[id]')].map(({ id }) => id);
const dropdown = (name: string): HTMLSelectElement => (
  document.querySelector(`select[aria-label="Filter publications by ${name}"]`) as HTMLSelectElement
);
const shownOption = (name: string): string | undefined => (
  dropdown(name).selectedOptions[0]?.textContent || undefined
);
const clearButton = (): HTMLButtonElement | undefined => (
  [...document.querySelectorAll('button')].find((button) => button.textContent === 'Clear filters')
);

const clear = (): void => act(() => clearButton()?.click());

describe('the publications page\'s filters', () => {
  failOnReactErrors();

  it('shows every publication without ?params, and nothing to clear', () => {
    visit(screen, '/publications/');
    expect(shownIDs()).toEqual(everyID);
    expect([shownOption('type'), shownOption('publisher')]).toEqual(['All (5)', 'All (5)']);
    expect(clearButton()).toBeUndefined();
    expect(address()).toBe('/publications/');
  });

  it('opens at the filters its address asks for, and leaves the address as it is', () => {
    visit(screen, '/publications/?type=Featured&publisher=HackerNews');
    expect(shownIDs()).toEqual(['news-1', 'news-2']);
    expect([shownOption('type'), shownOption('publisher')]).toEqual(['Featured (2)', 'Hacker News (2)']);
    expect(clearButton()).toBeDefined();
    expect(address()).toBe('/publications/?type=Featured&publisher=HackerNews');
  });

  it('shows every publication for a type and a publisher it does not know', () => {
    visit(screen, '/publications/?type=nonsense&publisher=constructor');
    expect(shownIDs()).toEqual(everyID);
    expect([shownOption('type'), shownOption('publisher')]).toEqual(['All (5)', 'All (5)']);
    expect(clearButton()).toBeUndefined();
  });

  it('puts the filters picked in the address, and takes them out with "All"', () => {
    visit(screen, '/publications/');
    pick(dropdown('type'), PublicationTag.ResearchCitation);
    expect(address()).toBe('/publications/?type=ResearchCitation');
    expect(shownIDs()).toEqual(['acm-1']);
    expect(clearButton(), 'with a type only').toBeDefined();
    pick(dropdown('publisher'), Publisher.ACM);
    expect(address()).toBe('/publications/?type=ResearchCitation&publisher=ACM');
    pick(dropdown('type'), 'All');
    expect(address()).toBe('/publications/?publisher=ACM');
    expect(clearButton(), 'with a publisher only').toBeDefined();
    pick(dropdown('publisher'), 'All');
    expect(address()).toBe('/publications/');
    expect(shownIDs()).toEqual(everyID);
  });

  it('goes back and forward through the filters picked', async () => {
    visit(screen, '/publications/');
    pick(dropdown('publisher'), Publisher.HackerNews);
    pick(dropdown('type'), PublicationTag.Coverage);
    expect(shownIDs()).toEqual(['news-3']);
    await travel('back');
    expect(address()).toBe('/publications/?publisher=HackerNews');
    expect(shownIDs()).toEqual(['news-1', 'news-2', 'news-3']);
    expect([shownOption('type'), shownOption('publisher')]).toEqual(['All (3)', 'Hacker News (3)']);
    await travel('back');
    expect(shownIDs()).toEqual(everyID);
    expect(clearButton()).toBeUndefined();
    await travel('forward');
    await travel('forward');
    expect(shownIDs()).toEqual(['news-3']);
    expect([shownOption('type'), shownOption('publisher')]).toEqual(['Coverage (1)', 'Hacker News (1)']);
  });

  // The address is the other page's before that page is loaded and drawn: read then, it has no
  // filters, and the whole list would flash on the way out.
  it('stays as it is while Back leaves for another page', async () => {
    visit(screen, '/publications/?type=Authored');
    await travel('back');
    expect(address()).toBe('/blog/');
    expect(shownIDs()).toEqual(['noon-1']);
    await routerDraws();
    expect(shownIDs(), 'drawn anew by the router').toEqual(['noon-1']);
  });

  it('clears both filters at once, as one step back, and hands its focus to the filters', async () => {
    visit(screen, '/publications/?type=Featured&publisher=HackerNews&utm_source=newsletter');
    const entries = window.history.length;
    clearButton()?.focus();
    clear();
    expect(address()).toBe('/publications/?utm_source=newsletter');
    expect(shownIDs()).toEqual(everyID);
    expect([shownOption('type'), shownOption('publisher')]).toEqual(['All (5)', 'All (5)']);
    expect(clearButton()).toBeUndefined();
    expect(window.history.length).toBe(entries + 1);
    expect(document.activeElement?.getAttribute('role')).toBe('group');
    expect(document.activeElement?.contains(dropdown('type'))).toBe(true);
    await travel('back');
    expect(shownIDs()).toEqual(['news-1', 'news-2']);
  });

  it('shows the filters in use even when no publication matches both', () => {
    visit(screen, '/publications/?type=Authored&publisher=ACM');
    expect(shownIDs()).toEqual([]);
    expect(document.querySelector('main')?.textContent).toContain('No publications match the selected filters.');
    expect([shownOption('type'), shownOption('publisher')]).toEqual(['Authored (0)', 'ACM (0)']);
    clear();
    expect(shownIDs()).toEqual(everyID);
  });

  it('takes up filters picked before its scripts have started', () => {
    visit(screen, '/publications/', () => {
      dropdown('type').value = PublicationTag.Featured;
      dropdown('publisher').value = Publisher.HackerNews;
    });
    expect(address()).toBe('/publications/?type=Featured&publisher=HackerNews');
    expect(shownIDs()).toEqual(['news-1', 'news-2']);
    expect([shownOption('type'), shownOption('publisher')]).toEqual(['Featured (2)', 'Hacker News (2)']);
  });

  // Safari may put the filters back in the dropdowns before the scripts start: no new picks.
  it('adds no step for Back when the browser puts back the filters the address has', () => {
    let steps = 0;
    visit(screen, '/publications/?type=Featured&publisher=HackerNews#news-1', () => {
      dropdown('type').value = PublicationTag.Featured;
      dropdown('publisher').value = Publisher.HackerNews;
      steps = window.history.length;
    });
    expect(window.history.length).toBe(steps);
    expect(address()).toBe('/publications/?type=Featured&publisher=HackerNews#news-1');
    expect(shownIDs()).toEqual(['news-1', 'news-2']);
  });

  it('keeps the anchor of a publication linked to until a filter is picked, and the focus after', () => {
    visit(screen, '/publications/#noon-1');
    expect(document.activeElement?.id).toBe('noon-1');
    dropdown('type').focus();
    pick(dropdown('type'), PublicationTag.Featured);
    expect(address()).toBe('/publications/?type=Featured');
    expect(shownIDs()).not.toContain('noon-1');
    pick(dropdown('type'), 'All');
    expect(address()).toBe('/publications/');
    expect(shownIDs()).toContain('noon-1');
    expect(document.activeElement).toBe(dropdown('type'));
  });
});
