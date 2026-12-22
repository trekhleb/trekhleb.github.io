import React from 'react';
import { Link } from '../../types/Link';
import HyperLink from './HyperLink';

type CardMediaMode = 'row' | 'column';

// The link around a card's picture. Its keyboard focus ring is drawn inside the picture, on a layer
// above it: the card clips anything outside, and the picture would paint over an inset outline.
export const cardMediaLinkClasses = "relative block h-full w-full focus-visible:outline-none focus-visible:after:absolute focus-visible:after:inset-0 focus-visible:after:z-[1] focus-visible:after:content-[''] focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-accent focus-visible:after:[outline-offset:-2px]";

export const cardMediaModeRow: CardMediaMode = 'row';
export const cardMediaModeColumn: CardMediaMode = 'column';

type CardMediaProps = {
  children: React.ReactNode,
  className?: string,
  mode?: CardMediaMode,
  link?: Link,
  // A click on the linked picture. Prevent its default to keep the page (e.g. to open a viewer).
  onClick?: (event: React.MouseEvent<HTMLAnchorElement>) => void,
};

// Card image area: 2:1 on top (column) or a side column on wide screens (row). 2:1 is the ratio
// the project covers are drawn at (median 2.00), so almost nothing gets cropped off the sides.
const CardMedia = (props: CardMediaProps): React.ReactElement | null => {
  const {
    children,
    className = '',
    mode = cardMediaModeColumn,
    link,
    onClick,
  } = props;

  const commonClasses = `relative block w-full shrink-0 overflow-hidden bg-subtle [&_img]:transition-opacity [&_img]:duration-300 group-hover:[&_img]:opacity-90 ${className}`;

  const classes = mode === cardMediaModeRow
    ? `${commonClasses} aspect-[2/1] rounded-t-xl2 sm:aspect-auto sm:w-2/5 sm:rounded-l-xl2 sm:rounded-tr-none lg:w-1/4`
    : `${commonClasses} aspect-[2/1] rounded-t-xl2`;

  const wrappedChildren = link && link.url ? (
    <HyperLink link={link} formatted={false} className={cardMediaLinkClasses} onClick={onClick}>
      {children}
    </HyperLink>
  ) : children;

  return (
    <div className={classes}>
      {wrappedChildren}
    </div>
  );
};

export default CardMedia;
