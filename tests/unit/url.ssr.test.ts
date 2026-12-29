import { describe, expect, it } from 'vitest';

import { isSSR } from '../../src/utils/ssr';
import {
  deleteSearchParam, getSearchParam, getStringSearchParam, setSearchParam, setSearchParams,
} from '../../src/utils/url';

// The build renders every page without a browser (here, Vitest's default Node environment), so a
// page that reads ?params is built with their defaults: /projects/ is built sorted "Newest",
// whatever ?sort= a reader opens it with. The page then shows the reader's sort once its scripts
// run: see src/hooks/useSearchParams.ts.
describe('the address\'s ?params while the site is built', () => {
  it('knows there is no browser', () => {
    expect(isSSR).toBe(true);
  });

  it('gives the defaults', () => {
    expect(getSearchParam('sort')).toBe(null);
    expect(getStringSearchParam('sort', 'startDateDesc')).toBe('startDateDesc');
  });

  it('writes nothing, and does not fail', () => {
    expect(() => setSearchParam('sort', 'starsDesc')).not.toThrow();
    expect(() => deleteSearchParam('sort')).not.toThrow();
    expect(() => setSearchParams({ type: 'Authored', publisher: null })).not.toThrow();
  });
});
