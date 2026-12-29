import React from 'react';

import { Project as ProjectType, Projects as ProjectsType } from '../../types/Project';
import ProjectsList from '../elements/ProjectsList';
import PageLayout from '../layouts/PageLayout';
import PageHeader from '../shared/PageHeader';
import Badge from '../shared/Badge';
import SEO from '../shared/SEO';
import ProjectFilters, {
  sortByAchievementsDesc, sortByStarsDesc,
  sortByStartDateAsc, sortByStartDateDesc,
  SortOption, supportedSortOptions,
} from '../elements/ProjectFilters';
import {
  AchievementsStats,
  getAchievementsStats,
  getGitHubProjectStars,
  getTotalGetHubProjectStars,
  projectMapToArray,
} from '../../utils/project';
import Stars from '../shared/Stars';
import { useSearchParams } from '../../hooks/useSearchParams';
import { setSearchParam } from '../../utils/url';
import { pluralize } from '../../utils/numbers';

type ProjectsScreenProps = {
  projects: ProjectsType,
};

type ProjectSorter = {
  // Returns -1, 0, +1.
  sort: (a: ProjectType, b: ProjectType) => number,
};

type ProjectSorters = Record<SortOption, ProjectSorter>;

const SORT_PARAM_NAME = 'sort';

// @ts-ignore
const projectSorters: ProjectSorters = {
  [sortByStartDateDesc]: {
    sort: (a: ProjectType, b: ProjectType): number => {
      if (!a?.startDate || !b.startDate || a.startDate === b.startDate) {
        return 0;
      }
      return a.startDate > b.startDate ? -1 : 1;
    },
  },
  [sortByStartDateAsc]: {
    sort: (a: ProjectType, b: ProjectType): number => {
      if (!a?.startDate || !b.startDate || a.startDate === b.startDate) {
        return 0;
      }
      return a.startDate < b.startDate ? -1 : 1;
    },
  },
  [sortByStarsDesc]: {
    sort: (a: ProjectType, b: ProjectType): number => {
      const aStars = getGitHubProjectStars(a) || 0;
      const bStars = getGitHubProjectStars(b) || 0;
      if (aStars === bStars) {
        return 0;
      }
      return aStars > bStars ? -1 : 1;
    },
  },
  [sortByAchievementsDesc]: {
    sort: (a: ProjectType, b: ProjectType): number => {
      const aAchievements = a?.achievements?.length || 0;
      const bAchievements = b?.achievements?.length || 0;
      if (aAchievements === bAchievements) {
        return 0;
      }
      return aAchievements > bAchievements ? -1 : 1;
    },
  },
};

// The sort the address asks for (?sort=starsDesc), or the newest first when there is no such sort.
const getSortOption = (searchParams: URLSearchParams): SortOption => {
  const sortFromURL = searchParams.get(SORT_PARAM_NAME) as SortOption;
  return supportedSortOptions.includes(sortFromURL) ? sortFromURL : sortByStartDateDesc;
};

const ProjectsScreen = (props: ProjectsScreenProps): React.ReactElement => {
  const { projects } = props;

  // The sort is kept in the address (?sort=…), and only there: a reload or a shared link opens the
  // same list, and Back and Forward go through the sorts picked.
  const sortBy = getSortOption(useSearchParams());

  // Sorted by date first, so that projects that tie (as many stars, say) are the newest first: the
  // same address shows the same list, whichever sort was picked before it.
  const sortedProjects = projectMapToArray(projects)
    .sort(projectSorters[sortByStartDateDesc].sort)
    .sort(projectSorters[sortBy].sort);

  const onSort = (newSortOption: SortOption): void => {
    setSearchParam(SORT_PARAM_NAME, newSortOption);
  };

  const projectsNum = sortedProjects.length;

  /*
    A quiet note at the foot of the page, in the spirit of a build-time readout: how much is on
    record across the whole site. It follows the grid: left-aligned beside the cards, and centred
    once the grid drops to a single column — the same breakpoint at which the footer centres.
  */
  const achievements: AchievementsStats = getAchievementsStats(projects);
  const achievementsNote = achievements.achievementsNum ? (
    <p className="mt-6 text-center text-[11px] text-muted/80 sm:mt-7 sm:text-left">
      {`${pluralize(achievements.achievementsNum, 'achievement')} across ${achievements.projectsWithAchievementsNum} of ${pluralize(achievements.projectsNum, 'project')}`}
    </p>
  ) : null;

  return (
    <PageLayout>
      <SEO
        title="Projects"
        description={`${projectsNum} open-source projects and experiments by Oleksii Trekhleb that help people learn: algorithms and data structures in JavaScript, machine learning from scratch, Python, and interactive browser demos.`}
      />
      <div className="mb-2 flex items-start gap-3">
        <PageHeader>Projects</PageHeader>
        <Badge className="mt-2">{projectsNum}</Badge>
      </div>
      {/* The toolbar belongs to the list: 32px below the title, 24px above the cards. */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <ProjectFilters onSort={onSort} sortBy={sortBy} />
        <div className="flex items-center gap-1.5 text-sm text-muted">
          <span>Total stars:</span>
          <Stars stars={getTotalGetHubProjectStars(projects)} className="text-fg" />
        </div>
      </div>
      <ProjectsList projects={sortedProjects} />
      {achievementsNote}
    </PageLayout>
  );
};

export default ProjectsScreen;
