import { describe, expect, it } from 'vitest';

import { Profile } from '../../src/types/Profile';
import { Publication, PublicationTag, Publisher } from '../../src/types/Publication';
import {
  findPublicationAnchorProblems, getHighlightLogoReferences, getPublicationAnchorLink,
  getPublicationFilterParams, getPublicationFilterValues, PublicationFilterValues,
} from '../../src/utils/publication';

const publication = (id: string): Publication => ({ id, title: `Title of ${id}` } as Publication);

describe('getPublicationAnchorLink', () => {
  it('opens the publications page at the publication', () => {
    expect(getPublicationAnchorLink('techcrunch')).toEqual({ url: '/publications/#techcrunch' });
  });
});

describe('the publications page\'s filters in its address', () => {
  const read = (query: string): PublicationFilterValues => (
    getPublicationFilterValues(new URLSearchParams(query))
  );

  it('reads each by its key, and one that is not there as "All"', () => {
    expect(read('type=ResearchCitation&publisher=HackerNews')).toEqual({
      tag: PublicationTag.ResearchCitation, publisher: Publisher.HackerNews,
    });
    expect(read('type=Authored')).toEqual({ tag: PublicationTag.Authored, publisher: 'All' });
    expect(read('')).toEqual({ tag: 'All', publisher: 'All' });
  });

  it('reads a key it does not know as "All": empty, in other words or letters, or a property every object has', () => {
    ['', 'nonsense', 'Cited in research', 'researchcitation', 'All', 'constructor', '__proto__', 'toString'].forEach((key) => {
      const query = `type=${encodeURIComponent(key)}&publisher=${encodeURIComponent(key)}`;
      expect(read(query), key).toEqual({ tag: 'All', publisher: 'All' });
    });
  });

  it('writes only the filters given, "All" as a param to delete', () => {
    expect(getPublicationFilterParams({ tag: PublicationTag.ResearchCitation })).toEqual({ type: 'ResearchCitation' });
    expect(getPublicationFilterParams({ publisher: Publisher.HackerNews })).toEqual({ publisher: 'HackerNews' });
    expect(getPublicationFilterParams({ tag: 'All' })).toEqual({ type: null });
    expect(getPublicationFilterParams({ tag: 'All', publisher: 'All' })).toEqual({ type: null, publisher: null });
    expect(getPublicationFilterParams({})).toEqual({});
  });

  // Renamed, a type or a publisher would no longer open from the links out there.
  it('goes on reading the types and the publishers that links may have', () => {
    const types = [
      'Authored', 'Featured', 'Coverage', 'ResearchCitation', 'BookCitation', 'PatentCitation', 'ReferenceDocs',
    ];
    const publishers = `
      ACM ADTmag AITimeJournal ArXiv BetterProgramming BlekingeInstituteOfTechnology
      SeoulNationalUniversity DrexelUniversity BUET Metropolia UniversiteDeLille
      UniversitaetKoblenzLandau FHOberoesterreich StrathmoreUniversity UFES IManagerPublications UAB
      ISCRAM JohnsHopkinsUniversity Umweltbundesamt UniversityOfSplitFESB NYSDS UniversityOfMiamiIDSC
      BramUs CellPress CodeProject Changelog CtMagazin DOU DataDrivenInvestor DiceInsights
      EasysPublishing EuropeanPatentOffice GeeksForGeeks GitHubBlog HackerNews HackerNewsletter
      HackerNoon HanbitMedia HelloGitHub HowIGotJob IEEE IMasters InfoQ ITNEXT
      JavaScriptInPlainEnglish JavaScriptWeekly Juejin KDnuggets KIICE McMasterUniversity Medium
      MozillaMDNWebDocs Newline NodeWeekly Packt PyCodersWeekly QbitAI RuanYifengWeekly SBC
      SegmentFault SidebarIO Springer TechCrunch TLDRNewsletter TowardsDataScience FSUJena TUDelft
      UniversidadeDeBrasilia UniversidadeDoPorto UniversiteDeNamur UniversityOfPula UtrechtUniversity
      VictoriaUniversityOfWellington VirginiaCommonwealthUniversity Wikipedia Wiley Zenn Zenodo
    `.trim().split(/\s+/);
    expect(types.filter((type) => read(`type=${type}`).tag === 'All'), 'no longer types').toEqual([]);
    expect(publishers.filter((name) => read(`publisher=${name}`).publisher === 'All'), 'no longer publishers').toEqual([]);
  });

  it('reads back every type and every publisher it writes, each a plain word in the address', () => {
    const filters: Partial<PublicationFilterValues>[] = [
      ...Object.values(PublicationTag).map((tag) => ({ tag })),
      ...Object.values(Publisher).map((publisher) => ({ publisher })),
    ];
    filters.forEach((filter) => {
      const params = getPublicationFilterParams(filter);
      const [[name, key]] = Object.entries(params);
      expect(key, `${name} of "${Object.values(filter)[0]}"`).toMatch(/^[A-Za-z0-9]+$/);
      expect(read(`${name}=${key}`)).toEqual({ tag: 'All', publisher: 'All', ...filter });
    });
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
