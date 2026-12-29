import React from 'react';
import { hydrateRoot, Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { act } from 'react-dom/test-utils';
import {
  createHistory, HistorySource, LocationProvider, ServerLocation, useLocation,
} from '@gatsbyjs/reach-router';
import {
  afterEach, beforeEach, expect, MockInstance, vi,
} from 'vitest';

/*
  A page of the site in a browser (jsdom), for tests of what it does with its address: it is built
  to HTML, as Gatsby builds it, then opened at an address and taken over by React, with the site's
  router around it. As in Gatsby, the router draws the page anew on Back and Forward, and on the way
  to another page too, while that one is loading.
*/
const Routed = ({ screen }: { screen: React.ReactElement }): React.ReactElement => {
  useLocation();
  return React.cloneElement(screen);
};
let root: Root;

// The address from its path on.
export const address = (): string => window.location.href.replace(window.location.origin, '');

// Opens a page at an address, coming from another page of the site. `beforeScripts`: what the
// reader, or their browser, does before React takes the page over.
export const visit = (
  screen: React.ReactElement,
  url: string,
  beforeScripts?: () => void,
): void => {
  const page = React.createElement(Routed, { screen });
  const [path] = url.split(/[?#]/);
  document.body.innerHTML = `<div id="root">${renderToString(React.createElement(ServerLocation, { url: path }, page))}</div>`;
  window.history.replaceState(null, '', '/blog/');
  window.history.pushState(null, '', url);
  beforeScripts?.();
  // (The router's own history, which its types mistake for the browser's.)
  const history = createHistory(window as unknown as HistorySource) as unknown as History;
  act(() => {
    root = hydrateRoot(
      document.getElementById('root') as HTMLElement,
      React.createElement(LocationProvider, { history }, page),
    );
  });
};

export const pick = (dropdown: HTMLSelectElement, value: string): void => act(() => {
  Object.assign(dropdown, { value });
  dropdown.dispatchEvent(new Event('change', { bubbles: true }));
});

// Back and Forward take a moment: until the browser tells of the new address. The page is to show
// it at once, not only when the router draws the page anew, a frame later (routerDraws).
export const travel = (direction: 'back' | 'forward'): Promise<void> => act(async () => {
  const arrived = new Promise((resolve) => {
    window.addEventListener('popstate', resolve, { once: true });
  });
  window.history[direction]();
  await arrived;
});

export const routerDraws = (): Promise<void> => act(async () => {
  await new Promise(requestAnimationFrame);
});

// For the start of a file's tests: each fails on any error React logs, such as a page that it draws
// differently from the one built.
export const failOnReactErrors = (): void => {
  let consoleError: MockInstance;
  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => {
    act(() => root.unmount());
    expect(consoleError.mock.calls).toEqual([]);
  });
};
