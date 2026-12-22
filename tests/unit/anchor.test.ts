import { describe, expect, it } from 'vitest';

import { checkAnchorIDs } from '../../src/utils/anchor';

const items = (...ids: unknown[]): { id: unknown, where: string }[] => (
  ids.map((id: unknown, index: number) => ({ id, where: `item ${index}` }))
);

describe('checkAnchorIDs', () => {
  it('accepts lowercase slugs that start with a letter, and gives the ids back', () => {
    const { problems, ids } = checkAnchorIDs(items('techcrunch', 'acsac-2020', 'hacker-news-2018-05-23'));
    expect(problems).toEqual([]);
    expect([...ids]).toEqual(['techcrunch', 'acsac-2020', 'hacker-news-2018-05-23']);
  });

  it('flags an id that is missing or not such a slug', () => {
    const malformed = [
      undefined, 42, '', 'TechCrunch', '2020-acsac', 'double--dash', 'trailing-', 'with space',
    ];
    const { problems } = checkAnchorIDs(items(...malformed));
    expect(problems).toHaveLength(8);
    problems.forEach((problem: string) => expect(problem).toMatch(/not a lowercase slug/));
  });

  it('flags an id the page uses itself', () => {
    const { problems } = checkAnchorIDs(
      items('main', 'gatsby-focus-wrapper', 'achievements', 'fine'),
      new Set(['achievements']),
    );
    expect(problems).toEqual([
      'item 0: the page already uses this id',
      'item 1: the page already uses this id',
      'item 2: the page already uses this id',
    ]);
  });

  it('flags an id two items share, at the second one', () => {
    const { problems } = checkAnchorIDs(items('techcrunch', 'techcrunch'));
    expect(problems).toEqual(['item 1: another item on the page has this id']);
  });
});
