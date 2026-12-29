// @vitest-environment jsdom
import {
  beforeEach, describe, expect, it,
} from 'vitest';

import {
  deleteSearchParam,
  getBooleanSearchParam,
  getFloatSearchParam,
  getIntSearchParam,
  getSearchParam,
  getStringSearchParam,
  SEARCH_PARAMS_CHANGE_EVENT,
  setSearchParam,
  setSearchParams,
} from '../../src/utils/url';

// In a browser (jsdom): opens a page at an address, and reads the address back.
const open = (url: string): void => window.history.replaceState(null, '', url);
const address = (): string => `${window.location.pathname}${window.location.search}${window.location.hash}`;

describe('reading the address\'s ?params in the browser', () => {
  beforeEach(() => open('/projects/?sort=starsDesc&n=5&f=1.5&flag=TRUE#top'));

  it('gives a param, or null without it', () => {
    expect(getSearchParam('sort')).toBe('starsDesc');
    expect(getSearchParam('missing')).toBe(null);
  });

  it('gives the default for a param that is not there', () => {
    expect(getStringSearchParam('sort', 'startDateDesc')).toBe('starsDesc');
    expect(getStringSearchParam('missing', 'startDateDesc')).toBe('startDateDesc');
    expect(getIntSearchParam('n', 1)).toBe(5);
    expect(getIntSearchParam('f', 0), 'a whole number, even from a decimal').toBe(1);
    expect(getIntSearchParam('missing', 1)).toBe(1);
    expect(getFloatSearchParam('f', 0)).toBe(1.5);
    expect(getFloatSearchParam('missing', 0.5)).toBe(0.5);
  });

  it('reads a flag as true only when it says "true", in any case', () => {
    expect(getBooleanSearchParam('flag', false)).toBe(true);
    expect(getBooleanSearchParam('missing', true)).toBe(true);
    open('/?flag=yes');
    expect(getBooleanSearchParam('flag', true)).toBe(false);
  });
});

describe('writing the address\'s ?params in the browser', () => {
  beforeEach(() => open('/projects/?sort=starsDesc&n=5#top'));

  // The projects page's sort lives in its address, so a link or a reload opens the same order.
  it('sets a param as a new history entry, keeping the page and the other params', () => {
    const entries = window.history.length;
    setSearchParam('sort', 'achievementsDesc');
    expect(address()).toBe('/projects/?sort=achievementsDesc&n=5');
    expect(window.history.length).toBe(entries + 1);
    expect(getSearchParam('sort')).toBe('achievementsDesc');
  });

  it('adds a param to an address that has none', () => {
    open('/projects/');
    setSearchParam('sort', 'starsDesc');
    expect(address()).toBe('/projects/?sort=starsDesc');
  });

  it('deletes a param', () => {
    deleteSearchParam('n');
    expect(address()).toBe('/projects/?sort=starsDesc');
  });

  it('leaves no "?" and no "#" behind when it deletes the last param', () => {
    open('/projects/?sort=starsDesc#top');
    deleteSearchParam('sort');
    expect(window.location.href).toMatch(/\/projects\/$/);
  });

  it('sets and deletes several params at once, as one history entry', () => {
    const entries = window.history.length;
    setSearchParams({ sort: null, type: 'Authored', n: '6' });
    expect(address()).toBe('/projects/?n=6&type=Authored');
    expect(window.history.length).toBe(entries + 1);
  });

  it('adds no history entry when the params are as they are to be', () => {
    const entries = window.history.length;
    setSearchParam('sort', 'starsDesc');
    setSearchParams({ n: '5', type: null });
    expect(window.history.length).toBe(entries);
    expect(address()).toBe('/projects/?sort=starsDesc&n=5#top');
  });

  // Gatsby finds where the page was scrolled to by the key it keeps there: without it, Back from
  // another page opened a list sorted (or filtered) by the reader at its top.
  it('keeps the state of the history entry it starts from, as it takes the anchor out too', () => {
    window.history.replaceState({ key: '1767000000000' }, '', '/projects/#top');
    setSearchParam('sort', 'starsDesc');
    expect(window.history.state).toEqual({ key: '1767000000000' });
  });

  it('tells the page, once the address has changed', () => {
    const heard: string[] = [];
    const onChange = (): void => { heard.push(address()); };
    window.addEventListener(SEARCH_PARAMS_CHANGE_EVENT, onChange);
    setSearchParams({ sort: 'achievementsDesc', n: null });
    window.removeEventListener(SEARCH_PARAMS_CHANGE_EVENT, onChange);
    expect(heard).toEqual(['/projects/?sort=achievementsDesc']);
  });
});
