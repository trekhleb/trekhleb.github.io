import React from 'react';
import { SkillArea } from '../../types/Experience';
import { labelClasses, measureClasses, textClasses } from './ExperienceEntry';

type ExperienceSkillsProps = {
  skills: SkillArea[],
};

// A skill this short keeps to one line ("React Native"); a longer one, with its own list in
// parentheses, breaks between its words.
const shortSkill = 24;

// The skills, area by area: the area beside its list on wider screens (in the thirds of the entries
// above), over it on a phone. The list is plain text with commas, as the CV writes it.
const ExperienceSkills = (props: ExperienceSkillsProps): React.ReactElement | null => {
  const { skills } = props;
  if (!skills.length) {
    return null;
  }
  return (
    <dl className="divide-y divide-line border-t border-line">
      {skills.map((skill) => (
        <div key={skill.area} className="py-6 last:pb-0 sm:grid sm:grid-cols-3 sm:gap-x-8">
          <dt className={labelClasses}>{skill.area}</dt>
          <dd className={`mt-1 sm:col-span-2 sm:mt-0 ${textClasses} [text-wrap:pretty] ${measureClasses}`}>
            {skill.items.map((item, index) => (
              <React.Fragment key={item}>
                {index > 0 && ', '}
                <span className={item.length <= shortSkill ? 'whitespace-nowrap' : ''}>{item}</span>
              </React.Fragment>
            ))}
          </dd>
        </div>
      ))}
    </dl>
  );
};

export default ExperienceSkills;
