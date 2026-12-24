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

  it('gives a logo room around it in its framed tile, a wide wordmark more of the width', () => {
    const mark = classOf(html(React.createElement(OrgLogo, { name: 'A', logo: { srcPath: 'mark.png' } })));
    const wide = classOf(html(React.createElement(OrgLogo, { name: 'A', logo: { srcPath: 'wide.png' } })));
    expect(mark).toMatch(/\bp-\[7px\]/);
    expect(wide).toMatch(/\bp-\[5px\]/);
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

  it('draws every tile in one size: two lines of text high, on a phone and on wide screens', () => {
    const tile = classOf(html(React.createElement(OrgLogo, { name: 'A' })));
    ['h-11', 'w-11', 'lg:h-12', 'lg:w-12'].forEach((size) => expect(tile.split(' ')).toContain(size));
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

  it('sets the dates as text when asked: a dash between them, figures of their own widths', () => {
    expect(range({ startDate: '2019-06', present: true, asText: true })).toBe('Jun 2019 – Present');
    expect(range({ startDate: '2019-06', endDate: '2021', asText: true })).toBe('Jun 2019 – 2021');
    const classOf = (props: Record<string, unknown>): string => (
      attr(tagsWith(html(React.createElement(DateRange, props)), 'datetime')[0], 'class') || ''
    );
    expect(classOf({ startDate: '2019', asText: true })).not.toMatch(/tabular-nums/);
    expect(classOf({ startDate: '2019' })).toMatch(/\btabular-nums\b/);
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
    expect(shown).toMatch(/^AAcmeJun 2019 – Present, 7 yrs 7 mos 7 years 7 months, Remote/);
  });

  it('lists the titles held, dated by the year when there were several', () => {
    expect(shown).toContain('Senior Engineer, 2021 – Present');
    expect(shown).toContain('Engineer, 2019 – 2021');
  });

  it('sets the last title apart from the earlier ones', () => {
    const titles = markup.match(/<span class="[^"]*">(Senior Engineer|Engineer)<\/span>/g) || [];
    expect(titles.map(text)).toEqual(['Senior Engineer', 'Engineer']);
    expect(titles.map((title) => /\bfont-semibold\b/.test(title))).toEqual([true, false]);
  });

  // One team's markup, from its <li id> to its end.
  const team = (id: string): string => markup.slice(markup.indexOf(`<li id="${id}"`), markup.indexOf('</li>', markup.indexOf(`<li id="${id}"`)));

  it('tells each team: name, dates, what it builds and where, and what was done there', () => {
    expect(markup).toMatch(/<ol[^>]*aria-label="Teams at Acme"/);
    expect(team('acme-labs')).toMatch(/<h4[^>]*>Labs<\/h4>/);
    // The team of now, to the present; one that ended, to its end.
    // (By the year: short enough for the end of the name's line on a phone.)
    expect(text(team('acme-labs'))).toMatch(/^Labs, 2025 – Present, Data platform, Amsterdam/);
    expect(text(team('acme-web'))).toMatch(/^Web, 2019 – 2021, Sign-up/);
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

  it('tells one point as a sentence and several as a list, in a team and across them', () => {
    // (The lists of titles and of teams are named; what was done is the rest.)
    const lists = (points: string[]): (string | undefined)[] => {
      const teams = (job.teams || []).slice(0, 1).map((one) => ({ ...one, highlights: points }));
      const drawn = html(React.createElement(ExperienceJob, {
        job: { ...job, teams, highlights: points }, at: null,
      }));
      return (drawn.match(/<ul class="list-disc[^>]*>.*?<\/ul>/g) || []).map(text);
    };
    expect(lists(['One.'])).toEqual([]);
    expect(lists(['One.', 'Two.'])).toEqual(['One.Two.', 'One.Two. About the project']);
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
    expect(text(markupOne)).toContain('2011 – 2014, 3 yrs');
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
  it('heads a school with its name, dates and place, then tells what was earned and the facts', () => {
    const markup = html(React.createElement(ExperienceItem, {
      school: {
        id: 'uni', kind: 'degree', school: 'A University', degree: 'Master\'s degree', location: 'Ukraine', endDate: '2007', details: ['U.S. equivalent: M.S.'],
      },
    }));
    expect(markup).toMatch(/<h3[^>]*>A University<\/h3>/);
    expect(text(markup)).toBe('AA University2007, UkraineMaster\'s degreeU.S. equivalent: M.S.');
    expect((markup.match(/<p[^>]*>.*?<\/p>/g) || []).map(text)).toEqual(['Master\'s degree', 'U.S. equivalent: M.S.']);
    expect(tagsWith(markup, 'data-time-spent')).toHaveLength(0);
  });

  it('lists several facts about a school', () => {
    const markup = html(React.createElement(ExperienceItem, {
      school: {
        id: 'mooc', kind: 'courses', school: 'Courses', degree: 'Certificates', endDate: '2019', details: ['Deep Learning', 'Machine Learning'],
      },
    }));
    expect((markup.match(/<li[^>]*>.*?<\/li>/g) || []).map(text)).toEqual(['Deep Learning', 'Machine Learning']);
  });

  it('draws no empty line when a school has no facts', () => {
    const markup = html(React.createElement(ExperienceItem, {
      school: {
        id: 'mooc', kind: 'courses', school: 'Courses', degree: 'Certificates', startDate: '2018', endDate: '2019',
      },
    }));
    expect(text(markup)).toContain('2018 – 2019');
    expect((markup.match(/<(p|ul)\b[^>]*>.*?<\/\1>/g) || []).map(text)).toEqual(['Certificates']);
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

  it('keeps a short skill on one line, and lets a long one break between its words', () => {
    const markup = html(React.createElement(ExperienceSkills, {
      skills: [{ area: 'All', items: ['React Native', 'LLM apps on Anthropic, OpenAI, and Google APIs'] }],
    }));
    const whole = markup.match(/<span class="whitespace-nowrap">[^<]*<\/span>/g) || [];
    expect(whole.map(text)).toEqual(['React Native']);
  });

  it('draws nothing without skills', () => {
    expect(html(React.createElement(ExperienceSkills, { skills: [] }))).toBe('');
  });
});
