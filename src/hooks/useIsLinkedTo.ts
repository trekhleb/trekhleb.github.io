import { useEffect, useState } from 'react';
import { useLocation } from '@gatsbyjs/reach-router';

/*
  Whether the page was opened at this item's anchor (/projects/<project>/#<id>, /publications/#<id>,
  e.g. from the home page), so the item can show a soft accent outline that helps the eye find it
  among its neighbours. Read from the router rather than CSS :target, which the browser does not
  update when Gatsby navigates without a page load; and set after mount, since the built page knows
  no hash and React keeps the built page's attributes when it takes the page over, so a value read
  in the first render would never show.

  The item also takes the focus (it gets tabIndex -1 while linked to): Gatsby leaves the focus at
  the top of the page after navigating, so the next Tab, or a screen reader, would start there,
  far from the item. No scrolling: the page is already there.
*/
export const useIsLinkedTo = (id: string | null | undefined): boolean => {
  const hash = useLocation()?.hash;
  const [isLinkedTo, setIsLinkedTo] = useState<boolean>(false);
  useEffect(() => {
    // Checked against the address too: picking a filter on the publications page takes the anchor
    // out of it, which the router does not hear of, and a row that the filters bring back must not
    // take the focus from them.
    setIsLinkedTo(!!id && hash === `#${id}` && hash === window.location.hash);
  }, [hash, id]);
  useEffect(() => {
    if (isLinkedTo && id) {
      document.getElementById(id)?.focus({ preventScroll: true });
    }
  }, [isLinkedTo, id]);
  return isLinkedTo;
};
