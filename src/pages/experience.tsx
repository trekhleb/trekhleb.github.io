import React from 'react';
import ExperienceScreen from '../components/screens/ExperienceScreen';
import { experience } from '../data/experience';
import { socialLinks } from '../data/socialLinks';

const Experience = (): React.ReactElement => {
  return (
    <ExperienceScreen experience={experience} socialLinks={socialLinks} />
  );
};

export default Experience;
