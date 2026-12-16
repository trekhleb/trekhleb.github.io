import { Image } from './Image';
import { DateString } from './Date';
import { Link } from './Link';

export type Achievement = {
  // The achievement's anchor on its project page: /projects/<project>/#<id>. A lowercase slug that
  // names the source ('techcrunch', 'columbia-nyspi'), with an issue number or a date only to tell
  // repeats of one source apart ('javascript-weekly-466', 'hacker-news-2018-05-23'). Unique within
  // its project (the build checks it), and never changed once published, since links point at it.
  id: string,
  title: string,
  link?: Link,
  // One screenshot, or several that the card lets you flip through. A plain `Image` keeps working
  // exactly as before; pass an array only when a single picture cannot tell the whole story.
  image?: Image | Image[],
  date?: DateString,
};
