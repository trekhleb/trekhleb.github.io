import { Link } from './Link';

// How an organization uses the work, which picks its icon: teaching (a course or a textbook),
// research (a paper or a thesis), software (a product that runs the code) or a public body.
export type UsedByKind = 'teaching' | 'research' | 'software' | 'public';

// One organization that uses or cites the work, with the exact fact behind it.
export type UsedByEntity = {
  name: string,
  kind: UsedByKind,
  // The fact in a few words ("Graduate course, 2023"), shown under the name.
  note: string,
  // The evidence itself: the course, the paper, the source file.
  link?: Link,
};

// A number with what it counts ("24" — "countries, from the US and UK to Korea and Brazil").
export type UsedByStat = {
  value: string,
  label: string,
};
