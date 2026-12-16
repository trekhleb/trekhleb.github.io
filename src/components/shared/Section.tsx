import React from 'react';
import { FiArrowRight } from '@react-icons/all-files/fi/FiArrowRight';

import H, { hLevel } from './H';
import HyperLink from './HyperLink';
import { Link } from '../../types/Link';

type SectionProps = {
  title: string,
  children: React.ReactNode,
  // "See all" style link rendered next to the title.
  moreLink?: Link,
  moreLabel?: React.ReactNode,
  description?: React.ReactNode,
  className?: string,
  id?: string,
};

// A titled block of the home page (featured projects, latest writing, ...).
const Section = (props: SectionProps): React.ReactElement | null => {
  const {
    title,
    children,
    moreLink,
    moreLabel = 'See all',
    description,
    className = '',
    id,
  } = props;

  if (!children) {
    return null;
  }

  const more = moreLink?.url ? (
    <HyperLink
      link={moreLink}
      className="group/more shrink-0 gap-1 text-sm font-medium text-muted"
      hoverClassName="hover:text-fg"
    >
      <span className="link-underline">{moreLabel}</span>
      <FiArrowRight
        size={16}
        aria-hidden="true"
        className="transition-transform duration-200 ease-out group-hover/more:translate-x-0.5"
      />
    </HyperLink>
  ) : null;

  return (
    <section id={id} className={`mt-16 sm:mt-24 ${className}`} aria-labelledby={id ? `${id}-title` : undefined}>
      {/* On a phone the title may come within 12px of its "more" link before it wraps (24px from
          640px up), so a title like "Used and cited by" keeps to one line. */}
      <div className="mb-6 flex items-end justify-between gap-3 sm:mb-8 sm:gap-6">
        <div className="min-w-0">
          {/* Balanced: squeezed by its "more" link on a phone, a title keeps no word alone. */}
          <H level={hLevel.h2} id={id ? `${id}-title` : undefined} className="[text-wrap:balance]">
            {title}
          </H>
          {description && (
            <p className="mt-1 text-sm text-muted">{description}</p>
          )}
        </div>
        {more}
      </div>
      {children}
    </section>
  );
};

export default Section;
