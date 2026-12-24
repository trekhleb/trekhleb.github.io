import { DateString } from '../types/Date';
import {
  Experience, Job, Role,
} from '../types/Experience';
import { fullYearsBetween } from './time';
import { numberToHeadlineString } from './numbers';
import projectStars from '../data/__generated__/projectStars.json';
import { GitHubStars } from '../types/GitHubStars';

// A DateString as the first moment of the period it names, in UTC: '2007' is 1 January 2007,
// '2007-08' is 1 August 2007.
export const startOfDate = (date: DateString): Date => {
  const [year, month = 1, day = 1] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
};

// The start of the career: the earliest start date of all the jobs.
export const careerStartDate = (experience: Experience): DateString | null => {
  const starts = experience.jobs.map((job) => job.startDate);
  if (!starts.length) {
    return null;
  }
  return starts.reduce((earliest, start) => (
    startOfDate(start) < startOfDate(earliest) ? start : earliest
  ));
};

// Full years in software, from the start of the career up to a moment (the build's, so the page
// as built and as the browser draws it say the same).
export const yearsOfExperience = (experience: Experience, at: Date): number | null => {
  const start = careerStartDate(experience);
  return start ? fullYearsBetween(startOfDate(start), at) : null;
};

// The job held now (it has no end date), and the title held there now.
export const currentJob = (experience: Experience): Job | null => (
  experience.jobs.find((job) => !job.endDate) || null
);

export const currentRole = (job: Job | null): Role | null => (
  job?.roles.find((role) => !role.endDate) || null
);

// A text of the data with its "{years}" filled in ("many" when the years are not known).
export const fillYears = (text: string, years: number | null): string => (
  text.split('{years}').join(years === null ? 'many' : `${years}`)
);

// A repository's GitHub stars, from the committed counts (npm run fetch-stars); null if unknown.
export const repoStars = (repo: string): number | null => {
  const stars: GitHubStars = projectStars;
  return stars[repo]?.stars ?? null;
};

// The "{stars:owner/repo}" of a text: the repository's stars as the home page writes them ("197K").
const starsPlaceholder = /\{stars:([\w.-]+\/[\w.-]+)\}/g;
// (String#match, not matchAll: matchAll would bring a polyfill into the page's scripts.)
export const starsPlaceholders = (text: string): string[] => (
  (text.match(starsPlaceholder) || []).map((placeholder) => placeholder.slice('{stars:'.length, -1))
);

// A text of the data with all its placeholders filled in: the years, and the stars (a count not
// known reads "many").
export const fillText = (text: string, years: number | null): string => fillYears(text, years)
  .replace(starsPlaceholder, (match: string, repo: string) => {
    const stars = repoStars(repo);
    return stars === null ? 'many' : numberToHeadlineString(stars);
  });

// A time spent somewhere, in years and months.
export type Duration = { years: number, months: number };

/*
  The time spent in a job, counted as LinkedIn counts it, so the two agree: in months, the first
  and the last both counted (June 2019 to December 2026 is 7 years 7 months). A job held now runs
  to the month of a moment (the build's); without one, its time is not known (null). A date given
  as a year alone has no month to count from: such a job is counted in whole years, from the
  middle of one year to the middle of the other (2015 to 2019 is 4 years), and at least one.
*/
export const durationOf = (
  startDate: DateString,
  endDate: DateString | undefined,
  at: Date | null,
): Duration | null => {
  if (!endDate && !at) {
    return null;
  }
  const [startYear, startMonth] = startDate.split('-').map(Number);
  const [endYear, endMonth] = endDate
    ? endDate.split('-').map(Number)
    : [at?.getUTCFullYear() ?? 0, (at?.getUTCMonth() ?? 0) + 1];
  if (startMonth && endMonth) {
    const months = (endYear * 12 + endMonth) - (startYear * 12 + startMonth) + 1;
    return { years: Math.floor(months / 12), months: months % 12 };
  }
  // Months since the year 0, to the middle of a month or of a year.
  const middle = (year: number, month: number | undefined): number => (
    month ? year * 12 + month - 0.5 : year * 12 + 6
  );
  const years = Math.round((middle(endYear, endMonth) - middle(startYear, startMonth)) / 12);
  return { years: Math.max(1, years), months: 0 };
};

// A duration written out: short as LinkedIn writes it ("7 yrs 7 mos", "1 yr", "8 mos"), and in
// words for screen readers ("7 years 7 months").
export type DurationText = { short: string, long: string };

export const formatDuration = (duration: Duration): DurationText => {
  const write = (years: [string, string], months: [string, string]): string => [
    duration.years ? `${duration.years} ${years[duration.years === 1 ? 0 : 1]}` : '',
    duration.months ? `${duration.months} ${months[duration.months === 1 ? 0 : 1]}` : '',
  ].filter(Boolean).join(' ');
  return { short: write(['yr', 'yrs'], ['mo', 'mos']), long: write(['year', 'years'], ['month', 'months']) };
};

// The time spent in a job, written out; null when it is not known.
export const timeSpent = (
  startDate: DateString,
  endDate: DateString | undefined,
  at: Date | null,
): DurationText | null => {
  const duration = durationOf(startDate, endDate, at);
  return duration ? formatDuration(duration) : null;
};
