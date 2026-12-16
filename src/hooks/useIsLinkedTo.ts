import { useEffect, useState } from 'react';
import { useLocation } from '@gatsbyjs/reach-router';

/*
  Whether the page was opened at this item's anchor (/projects/<project>/#<id>, /publications/#<id>,
  e.g. from the home page), so the item can show a soft accent outline that helps the eye find it
  among its neighbours. Read from the router rather than CSS :target, which the browser does not
  update when Gatsby navigates without a page load; and set after mount, since the built page knows
  no hash and React keeps the built page's attributes when it takes the page over, so a value read
  in the first render would never show.
*/
export const useIsLinkedTo = (id: string | null | undefined): boolean => {
  const hash = useLocation()?.hash;
  const [isLinkedTo, setIsLinkedTo] = useState<boolean>(false);
  useEffect(() => {
    setIsLinkedTo(!!id && hash === `#${id}`);
  }, [hash, id]);
  return isLinkedTo;
};
