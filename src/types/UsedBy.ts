import { ProjectID } from './Project';

// How an organization uses the work, which picks its icon: teaching (a course or a textbook),
// research (a paper or a thesis), software (a product that runs the code) or a public body.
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

// A number with what it counts ("24" — "countries, from the US and UK to Korea and Brazil").
export type UsedByStat = {
  value: string,
  label: string,
};
