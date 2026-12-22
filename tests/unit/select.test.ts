import { describe, expect, it } from 'vitest';

import { getHydratedSelectAction } from '../../src/utils/select';

const values = ['startDateDesc', 'starsDesc', 'achievementsDesc'];

describe('getHydratedSelectAction', () => {
  it('leaves a select that already shows the page\'s choice', () => {
    expect(getHydratedSelectAction({ value: 'starsDesc', isBuilt: true }, 'starsDesc', values)).toBe('none');
    expect(getHydratedSelectAction({ value: 'starsDesc', isBuilt: false }, 'starsDesc', values)).toBe('none');
  });

  // The bug this guards against: /projects/?sort=starsDesc showed "Newest" and rewrote its URL to
  // ?sort=startDateDesc, because the built select's own option was taken for the reader's choice.
  it('shows the page\'s choice (from its URL) over the option the page was built with', () => {
    expect(getHydratedSelectAction({ value: 'startDateDesc', isBuilt: true }, 'starsDesc', values)).toBe('show');
  });

  it('adopts an option the reader picked before the page\'s scripts started', () => {
    expect(getHydratedSelectAction({ value: 'achievementsDesc', isBuilt: false }, 'startDateDesc', values)).toBe('adopt');
  });

  it('never adopts a value that is not on offer', () => {
    expect(getHydratedSelectAction({ value: 'unknown', isBuilt: false }, 'starsDesc', values)).toBe('show');
  });

  it('does nothing for a select without a value of its own', () => {
    expect(getHydratedSelectAction({ value: 'starsDesc', isBuilt: true }, undefined, values)).toBe('none');
  });
});
