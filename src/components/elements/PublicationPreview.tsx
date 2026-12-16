import React from 'react';
import { FiInfo } from '@react-icons/all-files/fi/FiInfo';

import Badge from '../shared/Badge';
import DateRange from '../shared/DateRange';
import HyperLink from '../shared/HyperLink';
import { Publication } from '../../types/Publication';
import Publisher from '../shared/Publisher';
import { publishers } from '../../data/publishers';
import Tooltip from '../shared/Tooltip';
import { useIsLinkedTo } from '../../hooks/useIsLinkedTo';

type PublicationPreviewProps = {
  publication: Publication | null;
};

const PublicationPreview = (
  props: PublicationPreviewProps,
): React.ReactElement | null => {
  const { publication } = props;

  // Linked to by its anchor (e.g. from a "Featured in" logo on the home page), the row is outlined.
  const isLinkedTo = useIsLinkedTo(publication?.id);

  if (!publication) {
    return null;
  }

  /* eslint-disable react/no-array-index-key */
  const publicationSummaryLines = publication.summary.map(
    (summaryLine: string | null, index: number) => (
      <p key={index}>{summaryLine}</p>
    ),
  );

  const publicationSummary = publicationSummaryLines.length ? (
    <div className="mt-2 text-[15px] leading-relaxed text-muted">{publicationSummaryLines}</div>
  ) : null;

  const publisherData = publishers[publication.publisher];

  const publisherDetails = publisherData?.description ? (
    <Tooltip content={publisherData.description} label={`About ${publication.publisher}`}>
      <FiInfo size={15} aria-hidden="true" />
    </Tooltip>
  ) : null;

  return (
    // Focused when linked to (see useIsLinkedTo), with the ring as its only mark: no outline,
    // and no rounding of the hairline above it.
    <li
      id={publication.id}
      tabIndex={isLinkedTo ? -1 : undefined}
      className={`relative py-6 ${isLinkedTo ? 'rounded-none outline-none' : ''}`}
    >
      {isLinkedTo ? (
        // Drawn around the row's text, not on the row: the rows have no side padding, and their
        // edges are the hairlines between them.
        <span aria-hidden="true" className="pointer-events-none absolute -inset-x-4 inset-y-2 rounded-xl ring-2 ring-accent/50" />
      ) : null}
      <h2 className="text-[17px] font-semibold leading-snug">
        <HyperLink link={publication.link} className="text-fg" hoverClassName="hover:text-accent">
          {publication.title}
        </HyperLink>
      </h2>
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
        <Publisher
          publisher={publication.publisher}
          publisherLogo={publisherData?.logo}
        />
        {publisherDetails}
        <span aria-hidden="true">•</span>
        <DateRange
          startDate={publication.date}
          className="text-xs text-muted"
        />
        <span aria-hidden="true">•</span>
        <Badge className="whitespace-nowrap">
          {publication.tag}
        </Badge>
      </div>
      {publicationSummary}
    </li>
  );
};

export default PublicationPreview;
