// @vitest-environment jsdom
import React from 'react';
import { createRoot, Root } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest';

import NavMenu from '../../src/components/shared/NavMenu';

// Gatsby's Link, as far as a click on it goes: it calls the link's onClick first, and leaves alone
// a click that this one has taken care of. Its navigate() goes to a page as a new step.
const followedByGatsby = vi.fn();
const navigate = vi.fn();
vi.mock('gatsby', () => ({
  navigate: (to: string): void => navigate(to),
  Link: ({ to, onClick, children }: {
    to: string, onClick: (event: React.MouseEvent) => void, children: React.ReactNode,
  }): React.ReactElement => React.createElement('a', {
    href: to,
    onClick: (event: React.MouseEvent) => {
      onClick(event);
      if (!event.defaultPrevented) {
        followedByGatsby();
        event.preventDefault();
      }
    },
  }, children),
}));

let root: Root;

// Clicks an item of the menu, on a page at an address.
const clickItem = (from: string, name: string, click: MouseEventInit = {}): void => {
  window.history.replaceState(null, '', from);
  act(() => root.render(React.createElement(NavMenu)));
  const item = [...document.querySelectorAll('a')].find((link) => link.textContent === name);
  act(() => {
    item?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...click }));
  });
};

describe('the menu', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    document.body.innerHTML = '<div id="root"></div>';
    root = createRoot(document.getElementById('root') as HTMLElement);
  });
  afterEach(() => act(() => root.unmount()));

  it.each([
    ['/projects/?sort=starsDesc#main', 'Projects', '/projects/'],
    ['/publications/?type=Authored', 'Publications', '/publications/'],
  ])('goes from %s to the whole list as a new step, for Back to return', (from, name, url) => {
    clickItem(from, name);
    expect(navigate.mock.calls).toEqual([[url]]);
    expect(followedByGatsby).not.toHaveBeenCalled();
  });

  it.each([
    ['the page one is on, with no ?params', '/projects/', 'Projects', {}],
    ['the page one is on, with ?params but no list', '/blog/?utm_source=mail', 'Blog', {}],
    ['another page', '/projects/?sort=starsDesc', 'Publications', {}],
    ['a click with Command held, for a new tab,', '/projects/?sort=starsDesc', 'Projects', { metaKey: true }],
    ['a click with Ctrl held, for a new tab,', '/projects/?sort=starsDesc', 'Projects', { ctrlKey: true }],
    ['a click with Shift held, for a new window,', '/projects/?sort=starsDesc', 'Projects', { shiftKey: true }],
    ['a click with Option held, to save the page,', '/projects/?sort=starsDesc', 'Projects', { altKey: true }],
    ['a click with the middle button, for a new tab,', '/projects/?sort=starsDesc', 'Projects', { button: 1 }],
  ])('leaves %s to Gatsby', (_, from, name, click) => {
    clickItem(from, name, click);
    expect(followedByGatsby).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();
  });
});
