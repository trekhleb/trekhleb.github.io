import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  describe, expect, it, vi,
} from 'vitest';

import DateRange from '../../src/components/shared/DateRange';
import MetaLine from '../../src/components/shared/MetaLine';
import OrgLogo from '../../src/components/shared/OrgLogo';
import RichText from '../../src/components/shared/RichText';
import TimeSpent from '../../src/components/elements/TimeSpent';
import ExperienceJob from '../../src/components/elements/ExperienceJob';
import ExperienceItem from '../../src/components/elements/ExperienceItem';
import ExperienceSkills from '../../src/components/elements/ExperienceSkills';
import { Job } from '../../src/types/Experience';

/*
  The parts of the experience page drawn to HTML: the line of facts, the time spent, bold text,
  the logo tile, the dates, and the entries made of them. What a test has not got is stood in for:
  the build's image data (a picture's size by its name), and the site's links (a plain <a>).
*/
vi.mock('../../src/hooks/useOrgLogo', () => ({
  useOrgLogo: (srcPath?: string): unknown => {
    const sizes: Record<string, [number, number]> = { 'wide.png': [600, 200], 'mark.png': [600, 600] };
    const size = srcPath ? sizes[srcPath] : undefined;
    return size ? {
      width: size[0], height: size[1], layout: 'fullWidth', images: {},
    } : undefined;
  },
}));
vi.mock('gatsby-plugin-image', () => ({
  GatsbyImage: (
    { objectFit, loading }: { objectFit?: string, loading?: string },
  ): React.ReactElement => (
    React.createElement('i', { 'data-picture': '', 'data-fit': objectFit, 'data-loading': loading })
  ),
}));
vi.mock('../../src/components/shared/HyperLink', () => ({
  default: (props: {
    link?: { url?: string }, className?: string, children?: React.ReactNode,
  }): React.ReactElement => (
    React.createElement('a', { href: props.link?.url, className: props.className }, props.children)
  ),
}));

const html = (element: React.ReactElement): string => renderToStaticMarkup(element);
// The text a reader gets: tags out, the characters HTML escapes back.
const text = (markup: string): string => markup.replace(/<[^>]+>/g, '')
  .replace(/&#x27;/g, '\'').replace(/&quot;/g, '"').replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&amp;/g, '&');
// The opening tags that carry an attribute, whatever their attributes' order (and, as in HTML,
// whatever the case of its name: React writes dateTime).
const tagsWith = (markup: string, attribute: string): string[] => (
  markup.match(new RegExp(`<[a-z]+[^>]*\\s${attribute}(="[^"]*")?[^>]*>`, 'gi')) || []
);
const attr = (tag: string, name: string): string | undefined => (
  new RegExp(`\\s${name}="([^"]*)"`, 'i').exec(tag)?.[1]
);

describe('MetaLine', () => {
  const markup = html(React.createElement(MetaLine, { items: ['Jun 2019 → Present', '7 yrs 7 mos'], className: 'text-sm' }));

  it('draws a dot before every fact, out of the text and hidden from screen readers', () => {
    const dots = tagsWith(markup, 'data-meta-dot');
    expect(dots).toHaveLength(2);
    dots.forEach((dot) => {
      expect(attr(dot, 'aria-hidden')).toBe('true');
      expect(attr(dot, 'class')).toMatch(/\bmeta-dot\b/);
      expect(attr(dot, 'class')).toMatch(/\btext-muted\b/);
    });
    expect(markup).not.toContain('·');
  });

  it('gives screen readers a comma between the facts, and the page\'s text reads the facts alone', () => {
    expect(markup.match(/<span class="sr-only">, <\/span>/g)).toHaveLength(1);
    expect(text(markup)).toBe('Jun 2019 → Present, 7 yrs 7 mos');
  });

  it('clips its box, so the dot before a fact that starts a line stays out of view', () => {
    const [line] = tagsWith(markup, 'data-meta-line');
    expect(attr(line, 'class')).toMatch(/\boverflow-hidden\b/);
    expect(attr(line, 'class')).toMatch(/\btext-sm\b/);
  });

  it('leaves out the facts that are not there, and draws nothing without any', () => {
    const some = html(React.createElement(MetaLine, { items: ['Uber', null, false, '', undefined] }));
    expect(tagsWith(some, 'data-meta-fact')).toHaveLength(1);
    expect(html(React.createElement(MetaLine, { items: [null, ''] }))).toBe('');
  });
});

describe('TimeSpent', () => {
  it('shows the time short, and gives it to screen readers in words', () => {
    const markup = html(React.createElement(TimeSpent, { time: { short: '7 yrs 7 mos', long: '7 years 7 months' } }));
    expect(attr(tagsWith(markup, 'data-time-spent')[0], 'data-time-spent')).toBe('7 years 7 months');
    expect(markup).toContain('<span aria-hidden="true">7 yrs 7 mos</span>');
    // (A space between the two, for the page's text: "7 yrs 7 mos 7 years 7 months".)
    expect(markup).toContain('<span class="sr-only"> 7 years 7 months</span>');
  });
});

describe('RichText', () => {
  it('draws the **bold** parts bold and the rest as it is', () => {
    const markup = html(React.createElement(RichText, { text: 'Built a **schema-discovery tool** in Go.' }));
    expect(markup).toMatch(/^Built a <strong[^>]*>schema-discovery tool<\/strong> in Go\.$/);
  });
});

describe('OrgLogo', () => {
  const classOf = (markup: string): string => attr(tagsWith(markup, 'data-org-logo')[0], 'class') || '';

  it('shows a logo whole, in a tile hidden from screen readers (the name is written beside it)', () => {
    const markup = html(React.createElement(OrgLogo, { name: 'Uber', logo: { srcPath: 'mark.png' } }));
    const [tile] = tagsWith(markup, 'data-org-logo');
    expect(attr(tile, 'aria-hidden')).toBe('true');
    expect(attr(tile, 'data-org-logo')).toBe('Uber');
    expect(attr(tagsWith(markup, 'data-picture')[0], 'data-fit')).toBe('contain');
    expect(attr(tagsWith(markup, 'data-picture')[0], 'data-loading')).toBe('lazy');
  });

  it('gives a logo room around it in its framed tile, a wide wordmark almost the whole width', () => {
    const mark = classOf(html(React.createElement(OrgLogo, { name: 'A', logo: { srcPath: 'mark.png' } })));
    const wide = classOf(html(React.createElement(OrgLogo, { name: 'A', logo: { srcPath: 'wide.png' } })));
    expect(mark).toMatch(/\bp-1\.5\b/);
    expect(wide).toMatch(/\bp-\[3px\]/);
    [mark, wide].forEach((tile) => expect(tile).toMatch(/\bborder\b.*\bborder-line\b.*\bbg-white\b/));
  });

  it('fetches the logo of the first entry at once', () => {
    const markup = html(React.createElement(OrgLogo, { name: 'A', logo: { srcPath: 'mark.png' }, eager: true }));
    expect(attr(tagsWith(markup, 'data-picture')[0], 'data-loading')).toBe('eager');
  });

  it('shows the organization\'s initial when it has no logo', () => {
    const markup = html(React.createElement(OrgLogo, { name: 'Web-studio Tochka' }));
    expect(text(markup)).toBe('W');
    expect(tagsWith(markup, 'data-picture')).toHaveLength(0);
  });

  it('draws a job\'s tile larger than a school\'s, and places it where it is asked to', () => {
    const md = classOf(html(React.createElement(OrgLogo, { name: 'A' })));
    const sm = classOf(html(React.createElement(OrgLogo, { name: 'A', size: 'sm' })));
    expect(md).toMatch(/\bh-10\b.*\bsm:h-11\b|\bsm:h-11\b.*\bh-10\b/);
    expect(sm).toMatch(/\bh-9\b/);
    expect(sm).not.toMatch(/\bh-10\b/);
    expect(classOf(html(React.createElement(OrgLogo, { name: 'A', className: 'sm:row-span-2' })))).toMatch(/sm:row-span-2/);
  });
});

describe('DateRange', () => {
  const range = (props: Record<string, unknown>): string => (
    text(html(React.createElement(DateRange, props)))
  );

  it('writes a start alone, unless asked to run it to the present', () => {
    expect(range({ startDate: '2019-06' })).toBe('Jun 2019');
    expect(range({ startDate: '2019-06', present: true })).toBe('Jun 2019 → Present');
  });

  it('writes a range with its end, present or not', () => {
    expect(range({ startDate: '2019-06', endDate: '2021' })).toBe('Jun 2019 → 2021');
    expect(range({ startDate: '2019-06', endDate: '2021', present: true })).toBe('Jun 2019 → 2021');
  });

  it('writes the day when asked, and gives the start as the machine-readable date', () => {
    expect(range({ startDate: '2019-06-17', withDay: true })).toBe('Jun 17, 2019');
    expect(attr(tagsWith(html(React.createElement(DateRange, { startDate: '2019-06', endDate: '2021' })), 'datetime')[0], 'datetime')).toBe('2019-06');
  });

  it('draws nothing without dates', () => {
    expect(html(React.createElement(DateRange, {}))).toBe('');
  });
});

// Entries drawn from a small job and school, to see every part of the data reach the page.
const job: Job = {
  id: 'acme',
  company: 'Acme',
  startDate: '2019-06',
  location: 'Remote',
  roles: [
    { title: 'Senior Engineer', startDate: '2021' },
    { title: 'Engineer', startDate: '2019-06', endDate: '2021' },
  ],
  teams: [
    {
      id: 'acme-labs', name: 'Labs', about: 'Data platform', location: 'Amsterdam', startDate: '2025-06', highlights: ['Built **the portal**.'],
    },
    {
      id: 'acme-web', name: 'Web', about: 'Sign-up', startDate: '2019-06', endDate: '2021', highlights: ['Shipped it.'],
    },
  ],
  highlights: ['Interviewed engineers.'],
  project: 'siteprom',
};

describe('ExperienceJob', () => {
  const markup = html(React.createElement(ExperienceJob, { job, at: new Date('2026-12-23T00:00:00Z') }));
  const shown = text(markup);

  it('heads the job with the company, its dates and the time spent there', () => {
    expect(markup).toMatch(/<h3[^>]*>Acme<\/h3>/);
    expect(shown).toContain('Jun 2019 → Present');
    expect(shown).toContain('7 yrs 7 mos');
  });

  it('puts a calendar before the dates of the job and of each team, not of each title', () => {
    const calendars = markup.match(/<time[^>]*><svg[^>]*aria-hidden="true"[^>]*>.*?<\/svg><span>([^<]+)<\/span><\/time>/g) || [];
    expect(calendars.map(text)).toEqual(['Jun 2019 → Present', '2025 → Present', '2019 → 2021']);
  });

  it('marks each place with a pin, hidden from screen readers: the team\'s, the job\'s', () => {
    const places = markup.match(/<span data-place=""[^>]*><svg[^>]*aria-hidden="true"[^>]*>.*?<\/svg><span>([^<]+)<\/span><\/span>/g) || [];
    expect(places.map(text)).toEqual(expect.arrayContaining(['Amsterdam', 'Remote']));
  });

  it('lists the titles held, dated when there were several, and where', () => {
    expect(shown).toContain('Senior Engineer, 2021 → Present');
    expect(shown).toContain('Engineer, Jun 2019 → 2021');
    expect(shown).toContain('Remote');
  });

  // One team's markup, from its <li id> to its end.
  const team = (id: string): string => markup.slice(markup.indexOf(`<li id="${id}"`), markup.indexOf('</li>', markup.indexOf(`<li id="${id}"`)));

  it('tells each team: name, dates, what it builds and where, and what was done there', () => {
    expect(markup).toMatch(/<ol[^>]*aria-label="Teams at Acme"/);
    expect(team('acme-labs')).toMatch(/<h4[^>]*>Labs<\/h4>/);
    // The team of now, to the present; one that ended, to its end.
    // (By the year: short enough for the end of the name's line on a phone.)
    expect(text(team('acme-labs'))).toContain('2025 → Present');
    expect(text(team('acme-labs'))).not.toContain('Jun 2025');
    expect(text(team('acme-web'))).toContain('2019 → 2021');
    expect(text(team('acme-labs'))).toContain('Data platform, Amsterdam');
    expect(markup).toContain('Built <strong class="font-semibold text-fg">the portal</strong>.');
  });

  it('tells what was done across the teams, closed by the link to the site\'s page about it', () => {
    expect(markup).toMatch(/<h4[^>]*>Across Acme<\/h4>/);
    expect(shown).toContain('Interviewed engineers. About the project');
    expect(markup).toMatch(/<a href="\/projects\/siteprom\/"[^>]*>About the project<\/a>/);
  });

  it('tells what was done across the teams even with no page of the site to link to', () => {
    const noProject = { ...job, project: undefined };
    const across = html(React.createElement(ExperienceJob, { job: noProject, at: null }));
    expect(across).toMatch(/<h4[^>]*>Across Acme<\/h4>/);
    expect(text(across)).toContain('Interviewed engineers.');
    expect(across).not.toContain('About the project');
  });

  it('closes the last of several points with the link, or shows the link alone', () => {
    const several: Job = {
      id: 'two', company: 'Two', startDate: '2008', endDate: '2011', roles: [{ title: 'Co-founder', startDate: '2008', endDate: '2011' }], highlights: ['First.', 'Second.'], project: 'siteprom',
    };
    expect(text(html(React.createElement(ExperienceJob, { job: several, at: null })))).toMatch(/First\.Second\. About the project$/);
    const linkOnly = { ...several, highlights: [] };
    const alone = html(React.createElement(ExperienceJob, { job: linkOnly, at: null }));
    expect(alone).toMatch(/<p[^>]*><a href="\/projects\/siteprom\/"[^>]*>About the project<\/a><\/p>/);
  });

  it('gives one title held throughout no dates of its own (the job\'s are above)', () => {
    const one: Job = {
      id: 'one', company: 'One', startDate: '2011', endDate: '2014', roles: [{ title: 'Developer', startDate: '2011', endDate: '2014' }], highlights: ['Did it.'],
    };
    const markupOne = html(React.createElement(ExperienceJob, { job: one, at: null }));
    expect(markupOne.match(/<time/g)).toHaveLength(1);
    expect(text(markupOne)).toContain('2011 → 2014, 3 yrs');
    expect(text(markupOne)).toContain('Developer');
  });

  it('fills the placeholders of what was done (the years, a repository\'s stars)', () => {
    const counted: Job = { ...job, teams: [], highlights: ['In software for **{years} years**.'] };
    const markupCounted = html(React.createElement(ExperienceJob, {
      job: counted, at: null, years: 19,
    }));
    expect(text(markupCounted)).toContain('In software for 19 years.');
  });

  it('leaves the time of a job held now out when the moment to count to is not known', () => {
    expect(text(html(React.createElement(ExperienceJob, { job, at: null })))).not.toMatch(/\d+ yrs?\b/);
  });
});

describe('ExperienceItem', () => {
  it('heads a school with its name and degree, its dates, then its facts with dots between', () => {
    const markup = html(React.createElement(ExperienceItem, {
      school: {
        id: 'uni', kind: 'degree', school: 'A University', degree: 'Master\'s degree', location: 'Ukraine', endDate: '2007', details: ['U.S. equivalent: M.S.'],
      },
    }));
    expect(markup).toMatch(/^<li id="uni"/);
    expect(text(markup)).toContain('A University, Master\'s degree');
    expect(text(markup)).toContain('2007');
    // Its dates, and where it is (its own line, under the name on wider screens); then the facts.
    expect(text(markup)).toContain('2007');
    // (<p> and its end: not an icon's <path>.)
    const facts = /<p(?:\s[^>]*)?>(.*?)<\/p>/.exec(markup)?.[1] || '';
    expect(text(facts)).toBe('U.S. equivalent: M.S.');
    expect(markup).toMatch(/<span data-place=""[^>]*><svg[^>]*aria-hidden="true"[^>]*>.*?<\/svg><span>Ukraine<\/span><\/span>/);
    expect(tagsWith(markup, 'data-time-spent')).toHaveLength(0);
  });

  it('draws no empty line when a school has no facts', () => {
    const markup = html(React.createElement(ExperienceItem, {
      school: {
        id: 'mooc', kind: 'courses', school: 'Courses', degree: 'Certificates', startDate: '2018', endDate: '2019',
      },
    }));
    expect(text(markup)).toContain('2018 → 2019');
    expect(markup).toMatch(/<time[^>]*><svg[^>]*aria-hidden="true"[^>]*>.*?<\/svg><span>2018 → 2019<\/span><\/time>/);
    expect(markup).not.toMatch(/<p[^>]*><\/p>|<p[^>]*><span[^>]*><\/span><\/p>/);
    expect(markup).not.toContain('<p');
  });
});

describe('ExperienceSkills', () => {
  it('lists the skills area by area', () => {
    const markup = html(React.createElement(ExperienceSkills, {
      skills: [{ area: 'Languages', items: ['TypeScript', 'Go'] }, { area: 'AI/ML', items: ['LLM apps on Anthropic, OpenAI, and Google APIs', 'RAG'] }],
    }));
    expect(markup.match(/<dt[^>]*>([^<]*)<\/dt>/g)?.map(text)).toEqual(['Languages', 'AI/ML']);
    const definitions = markup.match(/<dd[^>]*>.*?<\/dd>/g)?.map(text);
    expect(definitions).toEqual(['TypeScript, Go', 'LLM apps on Anthropic, OpenAI, and Google APIs, RAG']);
  });

  it('draws nothing without skills', () => {
    expect(html(React.createElement(ExperienceSkills, { skills: [] }))).toBe('');
  });
});
