import React from 'react';
import { SelectOption } from '../shared/Select';
import SortBy from '../shared/SortBy';

// These keys are the ?sort= values in links already out there: keep them.
export type SortOption = 'startDateAsc' | 'startDateDesc' | 'starsDesc' | 'achievementsDesc';

export const sortByStartDateAsc: SortOption = 'startDateAsc';
export const sortByStartDateDesc: SortOption = 'startDateDesc';
export const sortByStarsDesc: SortOption = 'starsDesc';
export const sortByAchievementsDesc: SortOption = 'achievementsDesc';

type Sorter = {
  title: string,
  hidden?: boolean,
}

type Sorters = Record<SortOption, Sorter>;

const sorters: Sorters = {
  [sortByStartDateDesc]: {
    title: 'Newest',
  },
  [sortByStartDateAsc]: {
    title: 'Oldest',
    hidden: true,
  },
  [sortByStarsDesc]: {
    title: 'Most starred',
  },
  [sortByAchievementsDesc]: {
    title: 'Most achievements',
  },
};

export const supportedSortOptions: SortOption[] = Object
  .keys(sorters)
  // @ts-ignore
  .filter((sortOption: SortOption) => !sorters[sortOption].hidden);

type ProjectFiltersProps = {
  sortBy: SortOption,
  onSort: (sortKey: SortOption) => void,
};

// The projects page's sort control.
const ProjectFilters = (props: ProjectFiltersProps): React.ReactElement => {
  const { onSort, sortBy } = props;

  const options: SelectOption[] = (Object.keys(sorters) as SortOption[])
    .filter((sorterKey: SortOption) => !sorters[sorterKey]?.hidden)
    .map((sorterKey: SortOption): SelectOption => ({
      value: sorterKey,
      label: sorters[sorterKey].title,
    }));

  return (
    <SortBy
      options={options}
      value={sortBy}
      onChange={(value: string): void => onSort(value as SortOption)}
      subject="projects"
    />
  );
};

export default ProjectFilters;
