// @see: https://www.gatsbyjs.com/docs/reference/config-files/gatsby-browser/
import React from 'react';
import { ShouldUpdateScrollArgs, WrapPageElementBrowserArgs } from 'gatsby';

// Global styles (tokens, fonts, prose, code highlighting for both colour schemes).
import './src/styles/global.css';

import RootLayout from './src/components/layouts/RootLayout';
import { isListPath } from './src/constants/routes';

/*
  Back and Forward between two lists of one page (its sorts, or its filters): the browser puts the
  reader where they were in each. Gatsby knows only one place per visit to a page, the last one, and
  would take them there instead.
*/
export function shouldUpdateScroll(args: ShouldUpdateScrollArgs): boolean | undefined {
  const { prevRouterProps, routerProps, pathname } = args;
  const isSamePage = prevRouterProps?.location.pathname === pathname;
  // Gatsby sets it for a link ('PUSH'), and not for Back and Forward.
  const { action } = routerProps.location as { action?: string };
  if (!isListPath(pathname) || !isSamePage || action === 'PUSH') {
    return undefined;
  }
  // Gatsby writes the reader's place down as the page scrolls, for a reload and for the way back
  // from another page. It hears of a new address a moment after the browser has scrolled, and may
  // have put this place down for the list just left: it is to write it down once more.
  window.dispatchEvent(new Event('scroll'));
  return false;
}

// Wraps every page in a component.
export function wrapPageElement(args: WrapPageElementBrowserArgs): React.ReactElement {
  const { props, element } = args;
  return (
    <RootLayout {...props}>
      {element}
    </RootLayout>
  );
}
