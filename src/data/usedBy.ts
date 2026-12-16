import { UsedByEntity, UsedByStat } from '../types/UsedBy';
import { routes } from '../constants/routes';

// Counted by hand, unlike the site's other numbers: computing them would mean tagging every paper,
// thesis, course and book with its kind and country. Counted in December 2026. They only grow, so
// at worst they understate; recount when adding a notable citation, course or product.
export const usedByStats: UsedByStat[] = [
  { value: '58', label: 'papers, theses, courses and books use or cite my work' },
  { value: '24', label: 'countries, from the US and UK to Korea and Brazil' },
  { value: '6', label: 'products run my code, from genetics research to a government service' },
];

// The best-known names, one line each, each linked to its evidence: the achievement card on the
// project page, with the dated screenshot and the link to the source.
export const usedByEntities: UsedByEntity[] = [
  {
    name: 'Johns Hopkins',
    kind: 'teaching',
    note: 'Graduate course, 2023',
    link: { url: `${routes.projects.path}/homemade-machine-learning/#johns-hopkins-course`, caption: 'See the evidence' },
  },
  {
    name: 'Columbia University',
    kind: 'research',
    note: 'Autism study with NYSPI, 2019',
    link: { url: `${routes.projects.path}/machine-learning-octave/#columbia-nyspi`, caption: 'See the evidence' },
  },
  {
    name: 'Imperial College London',
    kind: 'teaching',
    note: 'Course resources, since 2023',
    link: { url: `${routes.projects.path}/homemade-machine-learning/#imperial-course`, caption: 'See the evidence' },
  },
  {
    name: 'University of Michigan',
    kind: 'software',
    note: 'Genetics software, since 2018',
    link: { url: `${routes.projects.path}/javascript-algorithms/#umich-locuszoom`, caption: 'See the evidence' },
  },
  {
    name: 'Cell Press',
    kind: 'research',
    note: 'iScience paper, 2026',
    link: { url: `${routes.projects.path}/machine-learning-octave/#iscience-cell-press`, caption: 'See the evidence' },
  },
  {
    name: 'IEEE',
    kind: 'research',
    note: 'DSN 2021 and VISSOFT 2022',
    link: { url: `${routes.projects.path}/trekhleb-dev/#ieee-dsn-2021`, caption: 'See the evidence' },
  },
  {
    name: 'European Patent Office',
    kind: 'public',
    note: 'Patent search report, 2024',
    link: { url: `${routes.projects.path}/machine-learning-experiments/#epo-search-report`, caption: 'See the evidence' },
  },
  {
    name: 'Cypress',
    kind: 'software',
    note: 'Testing tool’s source, since 2022',
    link: { url: `${routes.projects.path}/javascript-algorithms/#cypress`, caption: 'See the evidence' },
  },
];
