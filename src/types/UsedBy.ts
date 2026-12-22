import { ProjectID } from './Project';
import { Country } from './Country';

// How the work is used: on a card (Achievement's `use`), and as a name's icon on the home page.
// - research: a paper, a thesis or a research report;
// - teaching: a course, a workshop, a syllabus or a book;
// - public: a public body's own document, such as an agency's report or a patent search report;
// - software: a product or service that runs the code, whoever runs it (a government too).
export type UsedByKind = 'teaching' | 'research' | 'software' | 'public';

// One organization that uses or cites the work, with the exact fact behind it.
export type UsedByEntity = {
  name: string,
  kind: UsedByKind,
  // The fact in a few words ("Graduate course, 2023"), shown under the name.
  note: string,
  // The achievement that shows it, which the name links to: its project and its id (the card's
  // anchor on the project page). The build checks that it exists.
  achievement: { project: ProjectID, id: string },
};

// What a number counts in the cards' `use` tags (see src/utils/usedBy.ts).
export type UsedByCount = 'works' | 'countries' | 'products';

// Which number a stat shows, and its label. Only the countries' label names countries.
export type UsedByStat = {
  count: 'works' | 'products',
  label: string,
} | {
  count: 'countries',
  label: string,
  // The countries the label names: the build fails if no tagged work comes from one of them.
  named?: Country[],
};
