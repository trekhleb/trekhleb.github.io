// @vitest-environment jsdom
import { ShouldUpdateScrollArgs } from 'gatsby';
import {
  describe, expect, it, vi,
} from 'vitest';

import { shouldUpdateScroll } from '../../gatsby-browser';

/*
  Gatsby asks, for each page it draws, whether to take the reader to the place it has written down
  for that page. It writes one down as the page scrolls. `action`: a link ('PUSH'), or Back and
  Forward ('POP').
*/
const ask = (
  from: string | null,
  to: string,
  action?: string,
): { answer?: boolean, writtenDown: number } => {
  const writeDown = vi.fn();
  window.addEventListener('scroll', writeDown);
  const answer = shouldUpdateScroll({
    prevRouterProps: from ? { location: { pathname: from } } : undefined,
    routerProps: { location: { pathname: to, action } },
    pathname: to,
  } as unknown as ShouldUpdateScrollArgs);
  window.removeEventListener('scroll', writeDown);
  return { answer, writtenDown: writeDown.mock.calls.length };
};

describe('the reader\'s place on the way to a page', () => {
  it.each(['/projects/', '/publications/'])('is the browser\'s to find on Back and Forward between the lists of %s, and Gatsby\'s to write down', (path) => {
    expect(ask(path, path, 'POP')).toEqual({ answer: false, writtenDown: 1 });
  });

  it.each([
    ['by a link from a list to the whole of it', '/projects/', '/projects/', 'PUSH'],
    ['by Back or Forward from another page', '/blog/', '/projects/', 'POP'],
    ['by Back or Forward within a page that is no list', '/blog/', '/blog/', 'POP'],
    ['on a visit', null, '/projects/', undefined],
  ])('is Gatsby\'s to find %s', (_, from, to, action) => {
    expect(ask(from, to, action)).toEqual({ answer: undefined, writtenDown: 0 });
  });
});
