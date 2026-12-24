import { DateString } from './Date';
import { Image } from './Image';
import { ProjectID } from './Project';

// An organization's logo: a picture under src/images/experience, its name written beside it (so
// the logo is decorative).
export type Logo = Image;

// Dates are written as precisely as they are known: '2019', '2019-06' or '2019-06-17'. An entry
// without an endDate runs to the present.

// A title held at a company, for part of the time there.
export type Role = {
  title: string,
  startDate: DateString,
  endDate?: DateString,
};

// A team within a company, told on its own (Uber's teams, one after another).
export type Team = {
  // The anchor of its part of the page: /experience/#uber-av-labs.
  id: string,
  name: string,
  // What the team builds, in a phrase: "Uber's end-to-end machine-learning platform".
  about: string,
  location?: string,
  startDate: DateString,
  endDate?: DateString,
  // What was done there: one is shown as a sentence, several as a list.
  highlights: string[],
};

export type Job = {
  // The anchor of its part of the page: /experience/#uber.
  id: string,
  company: string,
  // The company's site: for search engines' structured data only (the job held now's), not shown.
  url?: string,
  logo?: Logo,
  location?: string,
  startDate: DateString,
  endDate?: DateString,
  // Newest first.
  roles: Role[],
  // What was done there (one is shown as a sentence, several as a list); with teams, what was done
  // across them (shown after them).
  highlights?: string[],
  // Newest first.
  teams?: Team[],
  // A project of this site about it, linked after what was done there.
  project?: ProjectID,
};

export type Education = {
  id: string,
  // A degree from a university (for search engines' structured data), or other courses.
  kind: 'degree' | 'courses',
  school: string,
  url?: string,
  logo?: Logo,
  location?: string,
  startDate?: DateString,
  endDate: DateString,
  degree: string,
  // Facts about it, each written whole: ['U.S. equivalent: M.S., Electronics Engineering']. One is
  // shown as a sentence, several as a list.
  details?: string[],
};

export type SkillArea = {
  area: string,
  items: string[],
};

// The texts of the summary, the highlights and the jobs' and teams' points take **bold** parts,
// "{years}" (the years in software) and "{stars:owner/repo}" (a repository's GitHub stars).
export type Experience = {
  // The page's introduction, a paragraph each.
  summary: string[],
  // The career's highlights, under the introduction (the top of the CV).
  highlights?: string[],
  // The page's description for search engines and shared links (about 160 characters), with
  // "{years}" too.
  description: string,
  // Every job, newest first.
  jobs: Job[],
  education: Education[],
  skills: SkillArea[],
};
