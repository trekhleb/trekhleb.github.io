import React from 'react';
import DateRange from '../shared/DateRange';
import MetaLine from '../shared/MetaLine';
import OrgLogo from '../shared/OrgLogo';
import Location from '../shared/Location';
import {
  entryBodyClasses, entryClasses,
} from './ExperienceJob';
import { Education } from '../../types/Experience';

type ExperienceItemProps = {
  school: Education,
};

/*
  A school: its name and what was earned there, its dates and where it is, then the facts about
  it. On wider screens the dates end the name's line (only dates on the right, as the jobs') and
  the place goes under the name; on a phone the dates and the place share the line under it.
*/
const ExperienceItem = (props: ExperienceItemProps): React.ReactElement => {
  const { school } = props;
  const facts = (school.details || []).filter(Boolean);
  return (
    <li id={school.id} className={`${entryClasses} py-5`}>
      <OrgLogo name={school.school} logo={school.logo} size="sm" className="sm:row-span-2" />
      <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-x-6">
        <h3 className="col-span-2 text-[15px] font-semibold leading-snug text-fg sm:col-span-1 sm:col-start-1 sm:row-start-1">
          <MetaLine items={[school.school, <span key="degree" className="font-normal text-muted">{school.degree}</span>]} />
        </h3>
        <MetaLine
          className="text-sm text-muted sm:col-start-2 sm:row-start-1"
          items={[<DateRange key="dates" startDate={school.startDate} endDate={school.endDate} withIcon />]}
        />
        {school.location && (
          <span className="text-sm text-muted sm:col-start-1 sm:row-start-2 sm:mt-0.5">
            <Location location={{ name: school.location }} small />
          </span>
        )}
      </div>
      {facts.length > 0 && (
        <p className={`${entryBodyClasses} mt-2 text-[15px] leading-relaxed text-fg/80 sm:mt-1`}>
          <MetaLine items={facts} />
        </p>
      )}
    </li>
  );
};

export default ExperienceItem;
