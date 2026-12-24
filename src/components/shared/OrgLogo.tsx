import React from 'react';
import { GatsbyImage } from 'gatsby-plugin-image';
import { useOrgLogo } from '../../hooks/useOrgLogo';
import { Logo } from '../../types/Experience';

type OrgLogoProps = {
  // The organization's name: its first letter stands in when there is no logo.
  name: string,
  logo?: Logo,
  // On screen at first paint (the first job's): fetched at once, not when it scrolls into view.
  eager?: boolean,
};

/*
  An organization's logo, as it is, in a small white tile as high as the two lines beside it (the
  name's and the facts'); decorative, since the name is written there. A wide wordmark gets more of
  the tile's width, any other logo more room around it (a square icon too: it reads as a logo in
  its tile, like the others). The logo appears at once when loaded, with no placeholder before it
  and no fade (the site has no motion: the picture plugin's own stylesheet fades pictures in).
*/
const OrgLogo = (props: OrgLogoProps): React.ReactElement => {
  const {
    name, logo, eager = false,
  } = props;
  const image = useOrgLogo(logo?.srcPath);
  const room = image && image.width / image.height > 1.6 ? 'p-[5px]' : 'p-[7px] lg:p-2';
  return (
    <span
      aria-hidden="true"
      data-org-logo={name}
      className={`flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-white lg:mt-0.5 lg:h-12 lg:w-12 ${room}`}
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
