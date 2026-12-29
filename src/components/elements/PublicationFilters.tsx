import React, { useRef } from 'react';
import { FiX } from '@react-icons/all-files/fi/FiX';
import Select, { SelectOption } from '../shared/Select';
import { Publication, PublicationTag, Publisher } from '../../types/Publication';
import { PublicationFilterValues } from '../../utils/publication';

type PublisherStat = Partial<Record<Publisher, number>>

type TagStat = Partial<Record<PublicationTag, number>>

type PublicationFiltersProps = PublicationFilterValues & {
  publications: Publication[],
  // Called with the filters to change, one or both.
  onFilter: (filters: Partial<PublicationFilterValues>) => void,
};

const PublicationFilters = (props: PublicationFiltersProps): React.ReactElement => {
  const {
    publications, publisher, tag, onFilter,
  } = props;

  // Faceted counts: each filter's numbers reflect the selection made in the other filter,
  // so the counts always show how many publications the user will actually see.
  const tagFilteredPublications = publications.filter(
    (publication) => tag === 'All' || publication.tag === tag,
  );
  const publisherFilteredPublications = publications.filter(
    (publication) => publisher === 'All' || publication.publisher === publisher,
  );

  // A filter in use stays on offer even with nothing to count, so its dropdown always shows it: an
  // address can ask for a type and a publisher that have no publications in common.
  const publishersStat: PublisherStat = tagFilteredPublications
    .reduce((stat, publication): PublisherStat => {
      if (stat[publication.publisher] === undefined) {
        // eslint-disable-next-line no-param-reassign
        stat[publication.publisher] = 0;
      }
      // eslint-disable-next-line no-param-reassign, @typescript-eslint/no-non-null-assertion
      stat[publication.publisher]! += 1;
      return stat;
    }, (publisher === 'All' ? {} : { [publisher]: 0 }) as PublisherStat);

  const tagsStat: TagStat = publisherFilteredPublications
    .reduce((stat, publication): TagStat => {
      if (stat[publication.tag] === undefined) {
        // eslint-disable-next-line no-param-reassign
        stat[publication.tag] = 0;
      }
      // eslint-disable-next-line no-param-reassign, @typescript-eslint/no-non-null-assertion
      stat[publication.tag]! += 1;
      return stat;
    }, (tag === 'All' ? {} : { [tag]: 0 }) as TagStat);

  const publisherOptions: SelectOption[] = [
    {
      value: 'All',
      label: `All (${tagFilteredPublications.length})`,
    },
    ...(Object.keys(publishersStat) as Publisher[])
      .sort((publisherA: Publisher, publisherB: Publisher) => (
        publisherA.localeCompare(publisherB, 'en', { sensitivity: 'base' })
      ))
      .map((currPublisher: Publisher): SelectOption => ({
        value: currPublisher,
        label: `${currPublisher} (${publishersStat[currPublisher]})`,
      })),
  ];

  // Tag options follow the PublicationTag enum declaration order.
  const tagOptions: SelectOption[] = [
    {
      value: 'All',
      label: `All (${publisherFilteredPublications.length})`,
    },
    ...Object.values(PublicationTag)
      .filter((currTag: PublicationTag) => tagsStat[currTag] !== undefined)
      .map((currTag: PublicationTag): SelectOption => ({
        value: currTag,
        label: `${currTag} (${tagsStat[currTag]})`,
      })),
  ];

  const onPublisherChange = (selectedPublisher: string): void => {
    onFilter({ publisher: selectedPublisher as Publisher | 'All' });
  };

  const onTagChange = (selectedTag: string): void => {
    onFilter({ tag: selectedTag as PublicationTag | 'All' });
  };

  // Clearing takes the button away, so the group takes the keyboard's focus from it first: the next
  // Tab goes to the first dropdown, not to the top of the page.
  const filtersRef = useRef<HTMLDivElement>(null);
  const onClear = (): void => {
    filtersRef.current?.focus({ preventScroll: true });
    onFilter({ tag: 'All', publisher: 'All' });
  };

  const clearButton = tag !== 'All' || publisher !== 'All' ? (
    <button
      type="button"
      onClick={onClear}
      className="col-start-2 -mb-3 -mt-2 inline-flex min-h-[2.5rem] shrink-0 items-center gap-1.5 justify-self-start rounded-full px-4 text-left text-sm font-medium text-muted transition-colors duration-150 ease-out hover:bg-subtle hover:text-fg focus-visible:-outline-offset-2 lg:my-0 lg:ml-5 lg:h-9 lg:min-h-0 lg:px-3"
    >
      <FiX className="-ml-px shrink-0" aria-hidden="true" />
      Clear filters
    </button>
  ) : null;

  // Both filters are the same pill-shaped dropdown: stacked with aligned labels on phones and
  // tablets (the group wrappers dissolve into the grid via `contents`), side by side on wider
  // screens. Proximity does the grouping there: 8px between a label and its control, 40px between
  // groups. "Clear filters" is for both, so it has a line of its own under them, or the same 40px
  // after the last one. Side by side, it never moves the list: the publisher's group has the rest
  // of the line to itself whatever is in it, and its dropdown makes room.
  return (
    <div
      ref={filtersRef}
      role="group"
      aria-label="Filters"
      tabIndex={-1}
      className="grid grid-cols-[max-content_1fr] items-center gap-x-3 gap-y-3 focus:outline-none lg:flex lg:flex-wrap lg:gap-x-10"
    >
      <div className="contents lg:flex lg:items-center lg:gap-2">
        <span className="text-sm text-muted">Type:</span>
        <div className="min-w-0">
          <Select
            options={tagOptions}
            value={tag}
            onChange={onTagChange}
            ariaLabel="Filter publications by type"
            fullWidth
          />
        </div>
      </div>
      <div className="contents lg:flex lg:min-w-0 lg:grow lg:basis-[30rem] lg:items-center lg:gap-2">
        <span className="text-sm text-muted">Publisher:</span>
        <div className="min-w-0">
          <Select
            options={publisherOptions}
            value={publisher}
            onChange={onPublisherChange}
            ariaLabel="Filter publications by publisher"
            fullWidth
          />
        </div>
        {clearButton}
      </div>
    </div>
  );
};

export default PublicationFilters;
