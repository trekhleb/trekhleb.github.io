import { describe, expect, it } from 'vitest';

import { Profile } from '../../src/types/Profile';
import { Publication } from '../../src/types/Publication';
import {
  findPublicationAnchorProblems, getHighlightLogoReferences, getPublicationAnchorLink,
} from '../../src/utils/publication';

const publication = (id: string): Publication => ({ id, title: `Title of ${id}` } as Publication);

describe('getPublicationAnchorLink', () => {
  it('opens the publications page at the publication', () => {
    expect(getPublicationAnchorLink('techcrunch')).toEqual({ url: '/publications/#techcrunch' });
  });
});

describe('getHighlightLogoReferences', () => {
  it('lists every highlight logo\'s publication, and where it is', () => {
    const profile: Profile = {
      highlights: [
        { heading: 'Featured in', logos: [{ publication: 'techcrunch' }, { publication: 'mdn-2022' }] },
        { label: 'Stars', totalStars: true },
      ],
    };
    expect(getHighlightLogoReferences(profile)).toEqual([
      { id: 'techcrunch', from: 'src/data/profile.ts: a "Featured in" logo' },
      { id: 'mdn-2022', from: 'src/data/profile.ts: a "Featured in" logo' },
    ]);
    expect(getHighlightLogoReferences({})).toEqual([]);
  });
});

describe('findPublicationAnchorProblems', () => {
  it('finds nothing wrong with good ids and links to them', () => {
    const problems = findPublicationAnchorProblems(
      [publication('techcrunch'), publication('dsn-2021')],
      [{ id: 'dsn-2021', from: 'the home page' }],
    );
    expect(problems).toEqual([]);
  });

  it('flags a malformed id, a shared one, and a link to a publication that is not there', () => {
    const problems = findPublicationAnchorProblems(
      [publication('TechCrunch'), publication('dsn-2021'), publication('dsn-2021')],
      [{ id: 'wikipedia', from: 'the home page' }],
    );
    expect(problems).toHaveLength(3);
    expect(problems[0]).toMatch(/publications\/#TechCrunch .*not a lowercase slug/);
    expect(problems[1]).toMatch(/publications\/#dsn-2021 .*another item on the page has this id/);
    expect(problems[2]).toBe('the home page links to publications/#wikipedia, which is not a publication');
  });
});
