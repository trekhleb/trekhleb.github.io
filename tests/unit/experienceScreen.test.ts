import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  describe, expect, it, vi,
} from 'vitest';

import ExperienceScreen from '../../src/components/screens/ExperienceScreen';
import { experience } from '../../src/data/experience';
import { socialLinks } from '../../src/data/socialLinks';
import { fillText, yearsOfExperience } from '../../src/utils/experience';
import { plainText } from '../../src/utils/text';

/*
  The whole experience page drawn from the real data, so every part of the data is seen to reach
  it: every text with its placeholders filled and its markers gone, every logo, the teams of now.
  What only a build has is stood in for: the build time, the page's frame, the head (its
  structured data kept), the pictures and the site's links.
*/
vi.mock('../../src/hooks/useBuildTime', () => ({
  useBuildTime: (): Date => new Date('2026-12-23T00:00:00Z'),
}));
vi.mock('../../src/components/layouts/PageLayout', () => ({
  default: ({ children }: { children: React.ReactNode }): React.ReactElement => (
    React.createElement('main', null, children)
  ),
}));
vi.mock('../../src/components/shared/SEO', () => ({
  ogTypeProfile: 'profile',
  titleModeBare: 'bare',
  default: (props: { description: string, jsonLd: unknown }): React.ReactElement => (
    React.createElement('script', {
      type: 'application/ld+json',
      'data-description': props.description,
      dangerouslySetInnerHTML: { __html: JSON.stringify(props.jsonLd) },
    })
  ),
}));
vi.mock('../../src/hooks/useOrgLogo', () => ({
  useOrgLogo: (srcPath?: string): unknown => (srcPath ? {
    width: 100, height: 100, layout: 'fullWidth', images: {},
  } : undefined),
}));
vi.mock('gatsby-plugin-image', () => ({
  GatsbyImage: (): React.ReactElement => React.createElement('i', { 'data-picture': '' }),
}));
vi.mock('../../src/components/shared/HyperLink', () => ({
  default: (props: {
    link?: { url?: string }, className?: string, children?: React.ReactNode,
  }): React.ReactElement => (
    React.createElement('a', { href: props.link?.url, className: props.className }, props.children)
  ),
}));

const markup = renderToStaticMarkup(
  React.createElement(ExperienceScreen, { experience, socialLinks }),
);
// The text a reader gets: no head, no tags, the characters HTML escapes back.
const text = (html: string): string => html.replace(/<script[\s\S]*?<\/script>/g, '')
  .replace(/<[^>]+>/g, '')
  .replace(/&#x27;/g, '\'')
  .replace(/&quot;/g, '"')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&amp;/g, '&');
const shown = text(markup);
const years = yearsOfExperience(experience, new Date('2026-12-23T00:00:00Z'));
const written = (data: string): string => plainText(fillText(data, years));
// An entry's markup by its id: from its <li id> to the end of that item.
const part = (id: string): string => {
  const start = markup.indexOf(` id="${id}"`);
  return start === -1 ? '' : markup.slice(start, markup.indexOf('</li>', start));
};

describe('ExperienceScreen', () => {
  it('shows every text of the data, its placeholders filled and its markers gone', () => {
    const texts = [
      ...experience.summary,
      ...(experience.highlights || []),
      ...experience.jobs.flatMap((job) => [
        job.company, job.location || '', ...job.roles.map((role) => role.title), ...(job.highlights || []),
        ...(job.teams || []).flatMap((team) => [team.name, team.about, team.location || '', ...team.highlights]),
      ]),
      ...experience.education.flatMap((school) => [
        school.school, school.degree, school.location || '', ...(school.details || []),
      ]),
      ...experience.skills.flatMap((skill) => [skill.area, ...skill.items]),
    ].filter(Boolean).map(written);
    expect(texts.filter((piece) => !shown.includes(piece))).toEqual([]);
    expect(shown).not.toMatch(/\*\*|\{(years|stars:)/);
  });

  it('runs the teams of now to the present', () => {
    const teamsOfNow = experience.jobs.flatMap((job) => job.teams || [])
      .filter((team) => !team.endDate);
    teamsOfNow.forEach((team) => {
      expect(text(part(team.id)), team.name).toMatch(/– Present/);
    });
  });

  it('closes a job that has teams with what was done across them', () => {
    experience.jobs.filter((job) => job.teams?.length && job.highlights?.length).forEach((job) => {
      expect(shown).toContain(`Across ${job.company}`);
    });
  });

  it('shows every logo the data names', () => {
    const logos = [...experience.jobs, ...experience.education]
      .filter((entry) => entry.logo?.srcPath);
    expect(markup.match(/data-picture/g)?.length).toBe(logos.length);
  });

  it('dates each school that has a start from its start to its end', () => {
    experience.education.filter((school) => school.startDate).forEach((school) => {
      expect(text(part(school.id)), school.school).toMatch(/\d{4} – \d{4}/);
    });
  });

  it('lists the career\'s highlights under the introduction, when the data has some', () => {
    const highlights = ['**Built** it in {years} years.'];
    const withHighlights = renderToStaticMarkup(React.createElement(ExperienceScreen, {
      experience: { ...experience, highlights }, socialLinks,
    }));
    expect(withHighlights).toMatch(/<ul aria-label="Career highlights"[^>]*><li><strong[^>]*>Built<\/strong> it in \d+ years\.<\/li><\/ul>/);
    // And none without.
    expect(renderToStaticMarkup(React.createElement(ExperienceScreen, {
      experience: { ...experience, highlights: [] }, socialLinks,
    }))).not.toContain('Career highlights');
  });

  it('gives search engines the texts filled in, with no markers', () => {
    const json = /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/.exec(markup)?.[1] || '';
    expect(json).toContain('"@type":"ProfilePage"');
    expect(json).not.toMatch(/\*\*|\{(years|stars:)/);
  });
});
