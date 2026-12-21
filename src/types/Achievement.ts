import { Image } from './Image';
import { DateString } from './Date';
import { Link } from './Link';
import { Country } from './Country';
import type { UsedByKind } from './UsedBy';

// What a card shows being done with the work: see `use` below.
export type AchievementUse = {
  // See UsedByKind: 'software' for a product, the others for a work.
  kind: UsedByKind,
  // The countries of the organizations behind it: a thesis's university, the institutions of a
  // paper's authors, a course's school, a product's maker. Several for a joint work; none for an
  // international body, such as the European Patent Office.
  countries: Country[],
  // When the use ended, if it has (a product that no longer runs the code); left out otherwise.
  until?: DateString,
};

export type Achievement = {
  /**
   * The achievement's anchor on its project page: /projects/<project>/#<id>. A lowercase slug,
   * starting with a letter, that names the source: 'techcrunch', 'columbia-nyspi'; a paper by its
   * venue and year, 'acsac-2020'; a newsletter by its issue number, 'javascript-weekly-466'; and a
   * date or year only to tell other repeats of one source apart, 'hacker-news-2018-05-23'. Unique
   * within its project (the build checks it), and never changed once published: links point at it.
   */
  id: string,
  title: string,
  link?: Link,
  // One screenshot, or several that the card lets you flip through. A plain `Image` keeps working
  // exactly as before; pass an array only when a single picture cannot tell the whole story.
  image?: Image | Image[],
  date?: DateString,
  /**
   * Set only on a card that shows the work used or cited: in a paper, thesis or report, in a
   * course or a book, or by a product that runs the code. Reach (stars, rankings, newsletters,
   * Hacker News, press) stays untagged, and so does a card left out on purpose. One card per work
   * or product: when two cards show the same one, tag only one of them. The tagged cards are what
   * the home page's "Used and cited by" numbers count: the 'software' ones are the products, the
   * others the papers, theses, reports, courses and books (counted by hand in src/data/usedBy.ts
   * until the page counts the tags).
   */
  use?: AchievementUse,
};
