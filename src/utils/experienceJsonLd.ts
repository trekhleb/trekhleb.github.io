import { Experience } from '../types/Experience';
import { currentJob, currentRole } from './experience';

/*
  What the experience data says about the person, in schema.org's terms, for the structured data
  of the home and experience pages: the title held now, where, the university degrees and the
  skills.
*/
export const personFacts = (experience: Experience): Record<string, unknown> => {
  const job = currentJob(experience);
  const role = currentRole(job);
  const degrees = experience.education.filter((school) => school.kind === 'degree');
  // (reduce, not flatMap: flatMap would bring a polyfill into the pages' scripts.)
  const skills = experience.skills.reduce<string[]>((all, skill) => all.concat(skill.items), []);
  return {
    ...(role ? { jobTitle: role.title } : {}),
    ...(job ? {
      worksFor: {
        '@type': 'Organization',
        name: job.company,
        ...(job.url ? { url: job.url } : {}),
      },
    } : {}),
    ...(degrees.length ? {
      alumniOf: degrees.map((school) => ({
        '@type': 'CollegeOrUniversity',
        name: school.school,
        ...(school.url ? { url: school.url } : {}),
      })),
    } : {}),
    ...(skills.length ? { knowsAbout: skills } : {}),
  };
};
