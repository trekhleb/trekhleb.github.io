import React from 'react';
import { FaRegHeart } from '@react-icons/all-files/fa/FaRegHeart';
import { FiBriefcase } from '@react-icons/all-files/fi/FiBriefcase';
import { FiMail } from '@react-icons/all-files/fi/FiMail';
import { FiRss } from '@react-icons/all-files/fi/FiRss';

import HyperLink from './HyperLink';
import { rssPath, supportURL } from '../../constants/links';
import SocialLinks from './SocialLinks';
import { profile } from '../../data/profile';
import FooterMenu from './FooterMenu';
import { FOOTER_NAV, routes } from '../../constants/routes';
import { authorName } from '../../data/siteMeta';
import { useBuildYear } from '../../hooks/useBuildYear';

type FooterProps = {
  className?: string;
};

const Footer = (props: FooterProps): React.ReactElement => {
  const { className = '' } = props;

  const withSupportLink = false;

  // The build's year, not the visitor's clock's (see useBuildYear).
  const year = useBuildYear();

  const linkClasses = 'inline-flex h-10 items-center gap-1.5 text-sm font-medium text-fg';

  return (
    <footer className={`mt-auto border-t border-line ${className}`}>
      {/* One row from 1024px up, where the name, the links and the icons fit side by side; under
          one another, centred, on narrower screens (the row would squeeze them and break). */}
      <div className="container-page flex flex-col items-center gap-4 py-8 text-center lg:flex-row lg:justify-between lg:py-10 lg:text-left">
        <div className="text-sm font-medium text-fg">
          © {year} {authorName}
        </div>

        {!!FOOTER_NAV.length && (
          <FooterMenu />
        )}

        {/* Narrower gaps on a phone, so the links fit on one line down to 320px wide. */}
        <nav aria-label="Footer" className="flex flex-wrap items-center justify-center gap-x-4 sm:gap-x-8">
          <HyperLink
            link={{ url: `${routes.experience.path}/` }}
            className={linkClasses}
            hoverClassName="hover:text-fg"
            startEnhancer={<FiBriefcase size={16} aria-hidden="true" />}
          >
            <span className="link-underline">{routes.experience.name}</span>
          </HyperLink>
          <HyperLink
            link={{ url: '/subscribe' }}
            className={linkClasses}
            hoverClassName="hover:text-fg"
            startEnhancer={<FiMail size={16} aria-hidden="true" />}
          >
            <span className="link-underline">Subscribe</span>
          </HyperLink>

          {withSupportLink && (
            <HyperLink
              link={{ url: supportURL }}
              className={linkClasses}
              hoverClassName="hover:text-fg"
              startEnhancer={<FaRegHeart size={16} aria-hidden="true" />}
            >
              <span className="link-underline">Support</span>
            </HyperLink>
          )}

          <HyperLink
            link={{ url: rssPath }}
            className={linkClasses}
            hoverClassName="hover:text-fg"
            startEnhancer={<FiRss size={16} aria-hidden="true" />}
          >
            <span className="link-underline">RSS</span>
          </HyperLink>
        </nav>

        <div className="flex flex-row items-center justify-center gap-1">
          <SocialLinks
            links={profile?.socialLinks}
            expandable={false}
            variant="plain"
          />
          <HyperLink
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-xl leading-none transition-colors hover:bg-subtle"
            hoverClassName="hover:text-fg"
            link={{
              url: 'https://war.ukraine.ua/',
              caption: 'Help Ukraine to survive the russian invasion',
            }}
          >
            <span role="img" aria-label="Flag of Ukraine">🇺🇦</span>
          </HyperLink>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
