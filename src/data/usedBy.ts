import { UsedByEntity, UsedByStat } from '../types/UsedBy';

// The numbers are counted from the cards' `use` tags (see src/utils/usedBy.ts), so tagging or
// untagging a card changes them.
export const usedByStats: UsedByStat[] = [
  {
    count: 'works',
    label: 'papers, theses, reports, courses and books use or cite my work',
  },
  {
    count: 'countries',
    label: 'countries they come from, among them the US, UK, Korea and Brazil',
    named: ['US', 'GB', 'KR', 'BR'],
  },
  {
    count: 'products',
    label: 'products run my code, from genetics software to a government service',
  },
];

// The best-known names, one line each, each linked to its achievement card on the project page
// (the dated screenshot and the link to the source).
export const usedByEntities: UsedByEntity[] = [
  {
    name: 'Johns Hopkins University',
    kind: 'teaching',
    note: 'Graduate course, 2023',
    achievement: { project: 'homemade-machine-learning', id: 'johns-hopkins-course' },
  },
  {
    name: 'Columbia University',
    kind: 'research',
    note: 'Autism research with NYSPI, 2019',
    achievement: { project: 'machine-learning-octave', id: 'columbia-nyspi' },
  },
  {
    name: 'Imperial College London',
    kind: 'teaching',
    note: 'Course resources, since 2023',
    achievement: { project: 'homemade-machine-learning', id: 'imperial-course' },
  },
  {
    name: 'University of Michigan',
    kind: 'software',
    note: 'Genetics software, since 2018',
    achievement: { project: 'javascript-algorithms', id: 'umich-locuszoom' },
  },
  {
    name: 'Cell Press',
    kind: 'research',
    note: 'iScience paper, 2026',
    achievement: { project: 'machine-learning-octave', id: 'iscience-2026' },
  },
  {
    name: 'IEEE',
    kind: 'research',
    note: 'DSN paper, 2021',
    achievement: { project: 'trekhleb-dev', id: 'dsn-2021' },
  },
  {
    name: 'European Patent Office',
    kind: 'public',
    note: 'Patent search report, 2024',
    achievement: { project: 'machine-learning-experiments', id: 'epo-search-report' },
  },
  {
    name: 'Cypress',
    kind: 'software',
    note: 'Browser testing tool, since 2022',
    achievement: { project: 'javascript-algorithms', id: 'cypress' },
  },
];
