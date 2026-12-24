import React from 'react';
import { GatsbyImage } from 'gatsby-plugin-image';
import { useOrgLogo } from '../../hooks/useOrgLogo';
import { Logo } from '../../types/Experience';

type OrgLogoProps = {
  // The organization's name: its first letter stands in when there is no logo.
  name: string,
  logo?: Logo,
  // A job's tile (md) or a school's (sm).
  size?: 'md' | 'sm',
  // On screen at first paint (the first job's): fetched at once, not when it scrolls into view.
  eager?: boolean,
  // Its place in the entry's layout.
  className?: string,
};

const sizes = {
  md: 'h-10 w-10 rounded-xl sm:h-11 sm:w-11',
  sm: 'h-9 w-9 rounded-lg',
};

/*
  An organization's logo, as it is, in a small white tile; decorative, since its name is written
  beside it. A wide wordmark gets almost the tile's whole width, any other logo some room around
  it (a square icon too: it reads as a logo in its tile, like the others). The logo appears at
  once when loaded, with no placeholder before it and no fade (the site has no motion: the
  picture plugin's own stylesheet fades pictures in).
*/
const OrgLogo = (props: OrgLogoProps): React.ReactElement => {
  const {
    name, logo, size = 'md', eager = false, className = '',
  } = props;
  const image = useOrgLogo(logo?.srcPath);
  const room = image && image.width / image.height > 1.6 ? 'p-[3px]' : 'p-1.5';
  return (
    <span
      aria-hidden="true"
      data-org-logo={name}
      className={`flex shrink-0 items-center justify-center overflow-hidden border border-line bg-white ${room} ${sizes[size]} ${className}`}
    >
      {image ? (
        <GatsbyImage
          image={image}
          alt=""
          style={{ height: '100%' }}
          objectFit="contain"
          loading={eager ? 'eager' : 'lazy'}
          className="h-full w-full [&_[data-main-image]]:!transition-none"
        />
      ) : (
        <span className="text-[15px] font-semibold leading-none text-muted">{name.charAt(0)}</span>
      )}
    </span>
  );
};

export default OrgLogo;
