import React from 'react';

import { UsedByEntity } from '../../types/UsedBy';
import HyperLink from '../shared/HyperLink';
import { usedByKindIcons } from '../shared/usedByKinds';
import { getProjectAchievementLink } from '../../utils/project';
import { ResolvedUsedByStat } from '../../utils/usedBy';

type UsedByProps = {
  stats: ResolvedUsedByStat[],
  entities: UsedByEntity[],
};

/*
  Who builds on the work: a few numbers, then the best-known names, each with the fact behind
  it, linked to its achievement card. Numbers set like the hero's; the names flow one after
  another, like the "Featured in" names in the hero, so rows fill up at any width instead of
  leaving gaping columns. Icons instead of logos: they say what kind of use it is, and they
  borrow no one's brand.
*/
const UsedBy = (props: UsedByProps): React.ReactElement | null => {
  const { stats, entities } = props;

  if (!stats.length && !entities.length) {
    return null;
  }

  // On phones each number leads its own row, right-aligned so the numbers form one column and the
  // labels start on one line; from tablets up the numbers stand in three columns over their labels.
  const numbers = stats.length ? (
    <div className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-5 border-b border-line pb-8 sm:grid-cols-3 sm:items-start sm:gap-8">
      {stats.map((stat: ResolvedUsedByStat) => (
        <div key={stat.label} className="contents sm:block">
          <div aria-hidden="true" className="justify-self-end text-[2rem] sm:justify-self-auto font-semibold leading-none tracking-tight tabular-nums lg:text-[2.5rem]">
            {stat.value}
          </div>
          <p className="text-sm leading-snug text-muted [text-wrap:balance] sm:mt-2 sm:text-[15px]">
            {/* Read as one: the number with its label, not apart. */}
            <span className="sr-only">{`${stat.value} `}</span>
            {stat.label}
          </p>
        </div>
      ))}
    </div>
  ) : null;

  const names = entities.length ? (
    <ul className="mt-8 flex flex-wrap gap-x-10 gap-y-6">
      {entities.map((entity: UsedByEntity) => {
        const Icon = usedByKindIcons[entity.kind];
        const body = (
          <>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-subtle text-fg/70 ring-1 ring-line" aria-hidden="true">
              <Icon size={16} />
            </span>
            <span className="min-w-0">
              <span className="block text-[15px] font-semibold leading-snug text-fg transition-colors duration-150 ease-out group-hover/entity:text-accent">
                {entity.name}
              </span>
              <span className="mt-0.5 block text-sm leading-snug text-muted">{entity.note}</span>
            </span>
          </>
        );
        const { project, id } = entity.achievement;
        return (
          <li key={entity.name} className="max-w-full">
            <HyperLink
              link={getProjectAchievementLink(project, id)}
              formatted={false}
              className="group/entity flex items-start gap-3"
            >
              {body}
            </HyperLink>
          </li>
        );
      })}
    </ul>
  ) : null;

  return (
    <div>
      {numbers}
      {names}
    </div>
  );
};

export default UsedBy;
