import React from 'react';
import { SkillArea } from '../../types/Experience';

type ExperienceSkillsProps = {
  skills: SkillArea[],
};

// The skills, area by area: the area beside its list on wider screens, above it on a phone. The
// list is plain text with commas, as the CV writes it: its lines fill, a long skill breaking
// between its words (its own commas sit in parentheses).
const ExperienceSkills = (props: ExperienceSkillsProps): React.ReactElement | null => {
  const { skills } = props;
  if (!skills.length) {
    return null;
  }
  return (
    <dl className="divide-y divide-line border-y border-line">
      {skills.map((skill) => (
        <div key={skill.area} className="grid gap-1 py-4 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-6">
          <dt className="text-[15px] font-semibold text-fg">{skill.area}</dt>
          <dd className="text-[15px] leading-relaxed text-fg/80">{skill.items.join(', ')}</dd>
        </div>
      ))}
    </dl>
  );
};

export default ExperienceSkills;
