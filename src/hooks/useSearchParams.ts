import { useEffect, useRef, useSyncExternalStore } from 'react';

import { pauseScrollAnchoring } from '../utils/scroll';
import { SEARCH_PARAMS_CHANGE_EVENT } from '../utils/url';

const subscribe = (onChange: () => void): (() => void) => {
  window.addEventListener('popstate', onChange);
  window.addEventListener(SEARCH_PARAMS_CHANGE_EVENT, onChange);
  return (): void => {
    window.removeEventListener('popstate', onChange);
    window.removeEventListener(SEARCH_PARAMS_CHANGE_EVENT, onChange);
  };
};

// The built page knows no address, so no ?params.
const getBuiltSearch = (): string => '';

/*
  The address's ?params, for a page that shows what its address says. The page is drawn anew when it
  sets them itself (setSearchParams), and on Back and Forward. (On a link to the same page, Gatsby
  draws it anew, and it reads the address again.)

  Back and Forward are not left to Gatsby, which draws the page a frame later: by then, the browser
  has put the reader where they were, in a list that may have been longer or shorter.

  On a visit, React first takes over the page as it was built, without params, and draws the
  address's right after: read any earlier, they would not match the built page.
*/
export const useSearchParams = (): URLSearchParams => {
  // The page's own address, as last read. Back or Forward to another page changes the address
  // before that page is loaded and drawn: until then, this one stays as it is.
  const own = useRef<{ pathname: string, search: string }>();
  const getSearch = (): string => {
    const { pathname, search } = window.location;
    if (!own.current || own.current.pathname === pathname) {
      own.current = { pathname, search };
    }
    return own.current.search;
  };
  const search = useSyncExternalStore(subscribe, getSearch, getBuiltSearch);

  // The reader stays where they were on a reload, and where the browser puts them on Back and
  // Forward, whichever rows or cards the page then moves or takes out. (For these, React draws the
  // new params and runs this in one go, before the browser lays the page out.)
  useEffect(pauseScrollAnchoring, [search]);

  return new URLSearchParams(search);
};
