// The anchors that open a page at one item of its list, the way the home page links to its
// evidence: /projects/<project>/#<id> for an achievement, /publications/#<id> for a publication.

// A lowercase slug that starts with a letter.
const anchorIDFormat = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

// ids every page uses itself: main (MAIN_CONTENT_ID in PageLayout.tsx) and Gatsby's own
// (gatsby-focus-wrapper, gatsby-announcer, ...).
const isSiteID = (id: string): boolean => id === 'main' || id.startsWith('gatsby-');

// An item of a page's list, by its id, and how a message names it.
export type AnchoredItem = {
  id: unknown,
  where: string,
};

// Checks the ids of one page's items: each a lowercase slug that starts with a letter, not an id
// the page uses itself (every page's, and pageIDs), and not used twice. Gives the problems, as
// messages, and the ids the page has.
export function checkAnchorIDs(
  items: AnchoredItem[],
  pageIDs: Set<string> = new Set<string>(),
): { problems: string[], ids: Set<string> } {
  const problems: string[] = [];
  const ids = new Set<string>();
  items.forEach(({ id, where }: AnchoredItem) => {
    if (typeof id !== 'string' || !anchorIDFormat.test(id)) {
      problems.push(`${where}: missing, or not a lowercase slug that starts with a letter`);
      return;
    }
    if (isSiteID(id) || pageIDs.has(id)) {
      problems.push(`${where}: the page already uses this id`);
    } else if (ids.has(id)) {
      problems.push(`${where}: another item on the page has this id`);
    }
    ids.add(id);
  });
  return { problems, ids };
}
