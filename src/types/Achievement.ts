import { Image } from './Image';
import { DateString } from './Date';
import { Link } from './Link';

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
};
