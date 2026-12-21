import React, { useState } from 'react';

import { Achievement } from '../../types/Achievement';
import H, { hLevel } from '../shared/H';
import Badge from '../shared/Badge';
import Cards from '../shared/Cards';
import SortBy from '../shared/SortBy';
import { SelectOption } from '../shared/Select';
import { AchievementOrder, sortAchievements } from '../../utils/project';
import ProjectAchievement from './ProjectAchievement';

type ProjectAchievementsProps = {
  achievements: Achievement[] | null | undefined,
};

// The orders on offer, as the dropdown lists them.
const orderLabels: Record<AchievementOrder, string> = {
  oldest: 'Oldest',
  newest: 'Newest',
  usedFirst: 'Used & cited first',
};

const orderOptions: SelectOption[] = (Object.keys(orderLabels) as AchievementOrder[])
  .map((value: AchievementOrder): SelectOption => ({ value, label: orderLabels[value] }));

const ProjectAchievements = (props: ProjectAchievementsProps): React.ReactElement | null => {
  const { achievements } = props;

  // Oldest first unless the reader picks another order: the project's story as it happened. The
  // order lives in state only, not the URL, so the first render matches the built HTML.
  const [order, setOrder] = useState<AchievementOrder>('oldest');

  if (!achievements || !achievements.length) {
    return null;
  }

  const achievementsItems = sortAchievements(achievements, order).map(
    (achievement: Achievement) => (
      <ProjectAchievement
        achievement={achievement}
        listOrder={order}
        key={achievement.id}
      />
    ),
  );

  // The sort control belongs to the list, as on the projects page: 32px below the heading, 24px
  // above the cards.
  return (
    <section className="mt-14" aria-labelledby="achievements">
      <div className="mb-8 flex items-start gap-3">
        <H level={hLevel.h2} id="achievements">
          Achievements
        </H>
        <Badge className="mt-1">
          {achievements.length}
        </Badge>
      </div>
      <div className="mb-6">
        <SortBy
          options={orderOptions}
          value={order}
          onChange={(value: string): void => setOrder(value as AchievementOrder)}
          subject="achievements"
        />
      </div>
      <Cards>
        {achievementsItems}
      </Cards>
    </section>
  );
};

export default ProjectAchievements;
