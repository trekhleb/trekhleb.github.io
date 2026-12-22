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
  setSearchParam,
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
  it('sets a param as a new history entry, keeping the page, the other params and the #anchor', () => {
    const entries = window.history.length;
    setSearchParam('sort', 'achievementsDesc');
    expect(address()).toBe('/projects/?sort=achievementsDesc&n=5#top');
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
    expect(address()).toBe('/projects/?sort=starsDesc#top');
  });
});
