import React from 'react';
import DateRange from '../shared/DateRange';
import ExperienceEntry, { EntryPoints } from './ExperienceEntry';
import { Education } from '../../types/Experience';

type ExperienceItemProps = {
  school: Education,
};

// A school: its dates and place, then what was earned there (as a job's title) and the facts
// about it.
const ExperienceItem = (props: ExperienceItemProps): React.ReactElement => {
  const { school } = props;
  return (
    <ExperienceEntry
      name={school.school}
      logo={school.logo}
      facts={[
        <DateRange key="dates" startDate={school.startDate} endDate={school.endDate} asText />,
        school.location,
      ]}
    >
      <p className="text-[15px] font-semibold leading-6 text-fg lg:text-[17px]">{school.degree}</p>
      <EntryPoints points={school.details} className="mt-1" />
    </ExperienceEntry>
  );
};

export default ExperienceItem;
