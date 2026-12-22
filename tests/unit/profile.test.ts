import {
  describe, expect, it, vi,
} from 'vitest';

import { publishers } from '../../src/data/publishers';
import { Profile } from '../../src/types/Profile';
import { Projects } from '../../src/types/Project';
import { Publication, PublicationTag, Publisher } from '../../src/types/Publication';
import {
  countCitations, countHackerNewsFrontPages, LabelPart, resolveHighlights,
} from '../../src/utils/profile';

// GitHub's numbers, which a build fetches afresh into projectStars.json: fixed ones here.
vi.mock('../../src/data/__generated__/projectStars.json', () => ({
  default: {
    'trekhleb/big': {
      stars: 257186, forks: 31900, contributors: 211, updatedAt: '',
    },
    'trekhleb/small': { stars: 1500, updatedAt: '' },
  },
}));

const projects = {
  big: { id: 'big', gitHubRepo: { owner: 'trekhleb', repo: 'big' } },
  small: { id: 'small', gitHubRepo: { owner: 'trekhleb', repo: 'small' } },
  'no-repo': { id: 'no-repo' },
} as Projects;

const pub = (id: string, publisher: Publisher, tag = PublicationTag.Featured, url = `https://example.com/${id}`): Publication => ({
  id, title: id, summary: [], date: '2020-01-01', publisher, tag, link: { url },
});

// A caption as it reads: emphasised parts in [brackets], a non-breaking space as "~".
const read = (label: LabelPart[] | undefined): string | undefined => label
  ?.map((part: LabelPart) => (part.emphasis ? `[${part.text}]` : part.text))
  .join('')
  .replace(/\u00a0/g, '~');

const caption = (label: string, publications: Publication[] = []): string | undefined => {
  const profile: Profile = { highlights: [{ label, totalStars: true }] };
  const [highlight] = resolveHighlights(profile, projects, publications);
  return read(highlight.label);
};

describe('countCitations', () => {
  it('counts the papers and books that cite the work', () => {
    const list = [
      pub('a', Publisher.IEEE, PublicationTag.ResearchCitation),
      pub('b', Publisher.Wiley, PublicationTag.BookCitation),
      pub('c', Publisher.TechCrunch, PublicationTag.Featured),
      pub('d', Publisher.EuropeanPatentOffice, PublicationTag.PatentCitation),
    ];
    expect(countCitations(list)).toBe(2);
  });
});

describe('countHackerNewsFrontPages', () => {
  it('counts Hacker News posts linked to a front-page archive, nothing else', () => {
    const list = [
      pub('hn-1', Publisher.HackerNews, PublicationTag.Featured, 'https://news.ycombinator.com/front?day=2018-05-23'),
      pub('hn-2', Publisher.HackerNews, PublicationTag.Featured, 'https://news.ycombinator.com/item?id=1'),
      pub('other', Publisher.Medium, PublicationTag.Featured, 'https://news.ycombinator.com/front?day=2020-01-01'),
    ];
    expect(countHackerNewsFrontPages(list)).toBe(1);
  });
});

describe('resolveHighlights', () => {
  it('shows a project\'s stars, rounded to thousands from 100K', () => {
    const fixture: Profile = { highlights: [{ label: 'stars', starsOfProject: 'big' }] };
    expect(resolveHighlights(fixture, projects, [])[0].value).toBe('257K');
  });

  it('adds up the stars of all projects', () => {
    // 257,186 + 1,500 stars: 258,686, whole thousands from 100K.
    const fixture: Profile = { highlights: [{ label: 'stars', totalStars: true }] };
    expect(resolveHighlights(fixture, projects, [])[0].value).toBe('259K');
  });

  it('fills a caption from the data, numbers in whole thousands with a plus, **words** marked', () => {
    const fixture: Profile = {
      highlights: [{
        label: 'stars on **big** · {forks} forks · {contributors} contributors',
        starsOfProject: 'big',
      }],
    };
    const [highlight] = resolveHighlights(fixture, projects, []);
    // A number and the word after it, and a "·" and the word before it, stay on one line. The
    // thousands are whole ones, never rounded up: 31,900 forks are "31K+".
    expect(read(highlight.label)).toBe('stars on [big]~· [31K+]~forks~· [211]~contributors');
  });

  it('counts the site\'s projects in a caption', () => {
    expect(caption('across {projects} projects')).toBe('across [3]~projects');
  });

  it('counts a newsletter\'s issues once each, however many pieces an issue had', () => {
    const issues = [
      pub('jsw-1', Publisher.JavaScriptWeekly, PublicationTag.Featured, 'https://javascriptweekly.com/issues/1'),
      pub('jsw-1-again', Publisher.JavaScriptWeekly, PublicationTag.Featured, 'https://javascriptweekly.com/issues/1'),
      pub('jsw-2', Publisher.JavaScriptWeekly, PublicationTag.Featured, 'https://javascriptweekly.com/issues/2'),
      pub('other', Publisher.NodeWeekly, PublicationTag.Featured, 'https://nodeweekly.com/issues/1'),
    ];
    expect(caption('{javascriptWeeklyIssues} issues', issues)).toBe('[2]~issues');
  });

  it('counts research papers, books and Hacker News front pages in a caption', () => {
    const list = [
      pub('paper', Publisher.IEEE, PublicationTag.ResearchCitation),
      pub('book', Publisher.Wiley, PublicationTag.BookCitation),
      pub('hn', Publisher.HackerNews, PublicationTag.Featured, 'https://news.ycombinator.com/front?day=2018-05-23'),
    ];
    expect(caption('{researchPapers} papers, {books} books, {hackerNewsFrontPages} front pages', list))
      .toBe('[1]~papers, [1]~books, [1]~front pages');
  });

  it('drops a caption with a number it does not have, but keeps the number', () => {
    const fixture: Profile = { highlights: [{ label: '{translations} translations', starsOfProject: 'small' }] };
    const [highlight] = resolveHighlights(fixture, projects, []);
    expect(highlight.label).toBe(undefined);
    expect(highlight.value).toBe('1.5K');
  });

  it('leaves out a number that would be zero or unknown', () => {
    const fixture: Profile = { highlights: [{ label: 'stars', starsOfProject: 'no-repo' }] };
    expect(resolveHighlights(fixture, projects, [])).toEqual([]);
    const noStars: Profile = { highlights: [{ label: 'stars', totalStars: true }] };
    expect(resolveHighlights(noStars, { 'no-repo': projects['no-repo'] }, [])).toEqual([]);
  });

  it('shows a heading with the logos of publications that are there, linked to them', () => {
    const fixture: Profile = {
      highlights: [{
        heading: 'Featured in',
        logos: [{ publication: 'techcrunch' }, { publication: 'gone' }, { publication: 'hn', name: 'HN' }],
      }],
    };
    const list = [pub('techcrunch', Publisher.TechCrunch), pub('hn', Publisher.HackerNews)];
    const [highlight] = resolveHighlights(fixture, projects, list);
    expect(highlight.value).toBe('Featured in');
    expect(highlight.isHeading).toBe(true);
    const logos = highlight.logos?.map((logo) => [logo.name, logo.link.url, logo.image?.srcPath]);
    expect(logos).toEqual([
      ['TechCrunch', '/publications/#techcrunch', publishers[Publisher.TechCrunch]?.logo?.srcPath],
      ['HN', '/publications/#hn', publishers[Publisher.HackerNews]?.logo?.srcPath],
    ]);
    expect(highlight.logos?.every((logo) => logo.image?.srcPath), 'every logo has its picture').toBe(true);
  });
});
