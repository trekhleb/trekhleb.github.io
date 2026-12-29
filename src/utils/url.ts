import { isSSR } from './ssr';

const getSearchParams = (): URLSearchParams => {
  const searchQuery = isSSR ? '' : document.location.search.substring(1);
  return new URLSearchParams(searchQuery);
};

export const getSearchParam = (name: string): string | null => {
  const searchParams = getSearchParams();
  return searchParams.get(name);
};

// Sent to the window when the ?params are changed from here: the browser itself tells of Back and
// Forward only (popstate). See src/hooks/useSearchParams.ts.
export const SEARCH_PARAMS_CHANGE_EVENT = 'searchparamschange';

// Sets ?params, and deletes the ones given as null, all in one new history entry. The page and the
// other params stay as they are, and so does the history entry's state: Gatsby keeps in it the key
// it finds the page's scroll position by, on the way back to it. The #anchor goes: a reload, and
// the way back, would open the page there, and it may no longer have what the anchor names. It goes
// from the entry left too: on Back, Chrome would go to it, and not to where the reader was.
export const setSearchParams = (params: Record<string, string | null>): void => {
  if (isSSR) {
    return;
  }
  const url = new URL(document.location.href);
  // Nothing new: no step for Back to undo. (Safari, coming back to a page, may put the reader's
  // choices back in its dropdowns, and each is then taken for a new pick: see Select.tsx.)
  const changes = Object.entries(params)
    .filter(([name, value]) => url.searchParams.get(name) !== value);
  if (!changes.length) {
    return;
  }
  url.hash = '';
  if (window.location.hash) {
    window.history.replaceState(window.history.state, '', url);
  }
  changes.forEach(([name, value]) => {
    if (value === null) {
      url.searchParams.delete(name);
    } else {
      url.searchParams.set(name, value);
    }
  });
  window.history.pushState(window.history.state, '', url);
  window.dispatchEvent(new Event(SEARCH_PARAMS_CHANGE_EVENT));
};

export const setSearchParam = (name: string, value: string): void => {
  setSearchParams({ [name]: value });
};

export const deleteSearchParam = (name: string): void => {
  setSearchParams({ [name]: null });
};

export const getStringSearchParam = (name: string, defaultValue: string): string => {
  const searchParam: string | null = getSearchParam(name);
  if (searchParam === null) {
    return defaultValue;
  }
  return searchParam;
};

export const getIntSearchParam = (name: string, defaultValue: number): number => {
  const searchParam: string | null = getSearchParam(name);
  if (searchParam === null) {
    return defaultValue;
  }
  return parseInt(searchParam, 10);
};

export const getFloatSearchParam = (name: string, defaultValue: number): number => {
  const searchParam: string | null = getSearchParam(name);
  if (searchParam === null) {
    return defaultValue;
  }
  return parseFloat(searchParam);
};

export const getBooleanSearchParam = (name: string, defaultValue: boolean): boolean => {
  const searchParam: string | null = getSearchParam(name);
  if (searchParam === null) {
    return defaultValue;
  }
  return searchParam.toLowerCase() === 'true';
};
