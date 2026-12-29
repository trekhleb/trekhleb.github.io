import { navigate } from 'gatsby';
import React from 'react';

import { isListPath, Route, TOP_NAV } from '../../constants/routes';
import { Link } from '../../types/Link';
import HyperLink from './HyperLink';

// To the page one is on already, Gatsby's Link adds no step to the history. From a sorted or
// filtered list (?sort=…) to the whole one there is one, for Back to return to the list picked.
const onItemClick = (event: React.MouseEvent<HTMLAnchorElement>, url: string): void => {
  const { pathname, search } = window.location;
  const isPlainClick = event.button === 0
    && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);
  if (isPlainClick && isListPath(url) && url === pathname && search) {
    event.preventDefault();
    navigate(url);
  }
};

const NavMenu = (): React.ReactElement => {
  const links = Object.values(TOP_NAV)
    .map((route: Route): React.ReactElement => {
      // Adding a / to the end of the links so that activeClassName parameter
      // would work correctly.
      const url = route.path === '/' ? route.path : `${route.path}/`;
      const link: Link = { url };
      return (
        <li key={route.path}>
          <HyperLink
            link={link}
            className="relative inline-flex h-11 items-center px-1 text-[14px] font-medium text-muted transition-colors duration-150 hover:text-fg sm:h-9 sm:rounded-lg sm:px-3 sm:text-[15px] sm:hover:bg-subtle"
            hoverClassName="hover:text-fg"
            activeClassName="is-active !text-fg after:absolute after:inset-x-1 after:bottom-0 after:h-0.5 after:rounded-full after:bg-fg sm:after:inset-x-3 sm:after:-bottom-px"
            partiallyActive
            onClick={(event): void => onItemClick(event, url)}
          >
            {route.name}
          </HyperLink>
        </li>
      );
    });

  return (
    // Phones: 14px between the words (4px item padding + 6px gap + 4px); wider screens: pills.
    <ul className="flex flex-row items-center gap-1.5 sm:gap-1">
      {links}
    </ul>
  );
};

export default NavMenu;
