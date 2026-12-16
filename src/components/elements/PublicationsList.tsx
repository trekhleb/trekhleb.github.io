import React from 'react';

import { Publication } from '../../types/Publication';
import PublicationPreview from './PublicationPreview';

type PublicationsListProps = {
  publications: Publication[],
};

// Newest first; every row carries its own date, so no extra grouping is needed.
const PublicationsList = (props: PublicationsListProps): React.ReactElement | null => {
  const { publications } = props;

  if (!publications.length) {
    return (
      <p className="text-sm text-muted">No publications match the selected filters.</p>
    );
  }

  const items = [...publications]
    .sort((publicationA, publicationB) => {
      const dateA = new Date(publicationA.date).getTime();
      const dateB = new Date(publicationB.date).getTime();
      return dateB - dateA;
    })
    .map((publication) => (
      <PublicationPreview
        publication={publication}
        // The id, unique on the page (the build checks it), and not the title: a publisher can
        // run one title more than once (JavaScript Weekly has featured "JavaScript Algorithms and
        // Data Structures" three times), and rows sharing a key stay on screen when filtered.
        key={publication.id}
      />
    ));

  return (
    <ul className="divide-y divide-line border-t border-line">
      {items}
    </ul>
  );
};

export default PublicationsList;
