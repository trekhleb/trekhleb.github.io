import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { getHydratedSelectAction } from './select';

const values = ['startDateDesc', 'starsDesc', 'achievementsDesc'];

describe('getHydratedSelectAction', () => {
  it('leaves a select that already shows the page\'s choice', () => {
    assert.equal(getHydratedSelectAction({ value: 'starsDesc', isBuilt: true }, 'starsDesc', values), 'none');
    assert.equal(getHydratedSelectAction({ value: 'starsDesc', isBuilt: false }, 'starsDesc', values), 'none');
  });

  // The bug this guards against: /projects/?sort=starsDesc showed "Newest" and rewrote its URL to
  // ?sort=startDateDesc, because the built select's own option was taken for the reader's choice.
  it('shows the page\'s choice (from its URL) over the option the page was built with', () => {
    assert.equal(getHydratedSelectAction({ value: 'startDateDesc', isBuilt: true }, 'starsDesc', values), 'show');
  });

  it('adopts an option the reader picked before the page\'s scripts started', () => {
    assert.equal(getHydratedSelectAction({ value: 'achievementsDesc', isBuilt: false }, 'startDateDesc', values), 'adopt');
  });

  it('never adopts a value that is not on offer', () => {
    assert.equal(getHydratedSelectAction({ value: 'unknown', isBuilt: false }, 'starsDesc', values), 'show');
  });

  it('does nothing for a select without a value of its own', () => {
    assert.equal(getHydratedSelectAction({ value: 'starsDesc', isBuilt: true }, undefined, values), 'none');
  });
});
