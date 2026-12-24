import {
  describe, expect, it, vi,
} from 'vitest';

import {
  careerStartDate, currentJob, currentRole, durationOf, fillText, fillYears, formatDuration,
  repoStars, starsPlaceholders, startOfDate, timeSpent, yearsOfExperience,
} from '../../src/utils/experience';
import { personFacts } from '../../src/utils/experienceJsonLd';
import { Experience } from '../../src/types/Experience';

// A career like the real one, small enough to read: a job held now, one before, the first one.
const career: Experience = {
  summary: ['{years} years in software.'],
  description: 'With {years} years in software.',
  jobs: [
    {
      id: 'now',
      company: 'Now Inc.',
      url: 'https://now.example',
      startDate: '2019-06',
      roles: [
        { title: 'Senior Engineer', startDate: '2021' },
        { title: 'Engineer', startDate: '2019-06', endDate: '2021' },
      ],
    },
    {
      id: 'before',
      company: 'Before Ltd.',
      startDate: '2015',
      endDate: '2019',
      roles: [{ title: 'Lead Engineer', startDate: '2015', endDate: '2019' }],
    },
    {
      id: 'first',
      company: 'First Studio',
      startDate: '2007-08',
      endDate: '2008',
      roles: [{ title: 'Developer', startDate: '2007-08', endDate: '2008' }],
      highlights: ['The first job.'],
    },
  ],
  education: [
    {
      id: 'uni', kind: 'degree', school: 'A University', url: 'https://uni.example', endDate: '2007', degree: 'Master\'s',
    },
    {
      id: 'mooc', kind: 'courses', school: 'Courses', startDate: '2018', endDate: '2019', degree: 'Certificates',
    },
  ],
  skills: [
    { area: 'Languages', items: ['TypeScript', 'Python'] },
    { area: 'Frontend', items: ['React'] },
  ],
};

const utc = (date: string): Date => new Date(`${date}T00:00:00Z`);

// The build and every visitor's browser must count the same: the zones where local time and UTC
// fall on different days (far east and far west of UTC), as in time.test.ts.
const zones: [string, number][] = [
  ['UTC', 0], ['Pacific/Kiritimati', -14 * 60], ['Pacific/Honolulu', 10 * 60],
];
const inZone = (zone: string, minutesBehindUTC: number): void => {
  vi.stubEnv('TZ', zone);
  // The zone has taken effect (Node applies a new TZ at once, but not in every kind of worker).
  expect(new Date('2026-08-01T00:00:00Z').getTimezoneOffset()).toBe(minutesBehindUTC);
};

describe('startOfDate', () => {
  it('reads a date at the precision it is written with, as the first moment of that period', () => {
    expect(startOfDate('2007')).toEqual(utc('2007-01-01'));
    expect(startOfDate('2007-08')).toEqual(utc('2007-08-01'));
    expect(startOfDate('2007-08-17')).toEqual(utc('2007-08-17'));
  });

  it.each(zones)('reads it in UTC in any time zone (%s)', (zone: string, minutesBehindUTC: number) => {
    inZone(zone, minutesBehindUTC);
    expect(startOfDate('2007-08').toISOString()).toBe('2007-08-01T00:00:00.000Z');
  });
});

describe('careerStartDate', () => {
  it('is the earliest start of all the jobs', () => {
    expect(careerStartDate(career)).toBe('2007-08');
  });

  it('compares dates of different precision by the moment each begins', () => {
    // A year begins before any of its months: "2007" (January) is earlier than "2007-08".
    const sameYear: Experience = {
      ...career,
      jobs: [...career.jobs, { ...career.jobs[2], id: 'jan', startDate: '2007' }],
    };
    expect(careerStartDate(sameYear)).toBe('2007');
  });

  it('is null for a career with no jobs', () => {
    expect(careerStartDate({ ...career, jobs: [] })).toBeNull();
  });
});

describe('yearsOfExperience', () => {
  it('counts full years from the start of the career up to a moment', () => {
    expect(yearsOfExperience(career, utc('2026-12-23'))).toBe(19);
    // Not quite 19 years yet the day before the anniversary.
    expect(yearsOfExperience(career, utc('2026-07-31'))).toBe(18);
    expect(yearsOfExperience(career, utc('2026-08-01'))).toBe(19);
  });

  it('is null for a career with no jobs', () => {
    expect(yearsOfExperience({ ...career, jobs: [] }, utc('2026-12-23'))).toBeNull();
  });
});

describe('currentJob and currentRole', () => {
  it('find the job and the title with no end date', () => {
    const job = currentJob(career);
    expect(job?.company).toBe('Now Inc.');
    expect(currentRole(job)?.title).toBe('Senior Engineer');
  });

  it('find nothing when every job has ended', () => {
    const ended: Experience = { ...career, jobs: career.jobs.map((job) => ({ ...job, endDate: '2026' })) };
    expect(currentJob(ended)).toBeNull();
    expect(currentRole(null)).toBeNull();
  });
});

describe('fillYears', () => {
  it('writes the years into every "{years}" of a text', () => {
    expect(fillYears('{years} years; {years} again', 19)).toBe('19 years; 19 again');
  });

  it('writes "many" when the years are not known, so no placeholder ever shows', () => {
    expect(fillYears('with {years} years in software', null)).toBe('with many years in software');
  });

  it('leaves a text without the placeholder as it is', () => {
    expect(fillYears('No years here.', 19)).toBe('No years here.');
  });
});

describe('fillText', () => {
  it('fills the years, and a repository\'s stars as the home page writes them', () => {
    const stars = repoStars('trekhleb/javascript-algorithms');
    expect(stars, 'the committed star count').toBeGreaterThan(1000);
    expect(fillText('{years} years; {stars:trekhleb/javascript-algorithms} stars', 19))
      .toMatch(/^19 years; \d+(\.\d)?K stars$/);
  });

  it('writes "many" for the stars of a repository with no count', () => {
    expect(repoStars('nobody/nothing')).toBeNull();
    expect(fillText('({stars:nobody/nothing} stars)', 19)).toBe('(many stars)');
  });

  it('finds the repositories a text counts the stars of', () => {
    expect(starsPlaceholders('{stars:a/b} and {stars:c-d/e.f}, {years}')).toEqual(['a/b', 'c-d/e.f']);
  });
});

describe('personFacts', () => {
  it('tells the title held now, where, the university degrees and the skills', () => {
    expect(personFacts(career)).toEqual({
      jobTitle: 'Senior Engineer',
      worksFor: { '@type': 'Organization', name: 'Now Inc.', url: 'https://now.example' },
      alumniOf: [{ '@type': 'CollegeOrUniversity', name: 'A University', url: 'https://uni.example' }],
      knowsAbout: ['TypeScript', 'Python', 'React'],
    });
  });

  it('leaves out what the data does not have', () => {
    const bare: Experience = {
      ...career, jobs: [], education: [], skills: [],
    };
    expect(personFacts(bare)).toEqual({});
  });
});

describe('durationOf', () => {
  it('counts the months as LinkedIn does, the first and the last both', () => {
    expect(durationOf('2019-06', '2026-12', null)).toEqual({ years: 7, months: 7 });
    expect(durationOf('2023-08', '2025-06', null)).toEqual({ years: 1, months: 11 });
    expect(durationOf('2020-01', '2020-12', null)).toEqual({ years: 1, months: 0 });
    expect(durationOf('2020-03', '2020-03', null)).toEqual({ years: 0, months: 1 });
  });

  it('counts a job held now to the month of the moment given, in UTC', () => {
    expect(durationOf('2019-06', undefined, utc('2026-12-23'))).toEqual({ years: 7, months: 7 });
    expect(durationOf('2019-06', undefined, utc('2026-05-31'))).toEqual({ years: 7, months: 0 });
    // Already January in UTC, still December west of it: the build and every browser agree.
    expect(durationOf('2019-06', undefined, new Date('2027-01-01T03:00:00Z')))
      .toEqual({ years: 7, months: 8 });
  });

  it.each(zones)('counts to the month of the moment in UTC, in any time zone (%s)', (zone: string, minutesBehindUTC: number) => {
    inZone(zone, minutesBehindUTC);
    // Half an hour into January in UTC is still December west of it, already January east of it.
    expect(durationOf('2019-06', undefined, new Date('2027-01-01T00:30:00Z'))).toEqual({ years: 7, months: 8 });
    expect(durationOf('2019-06', undefined, new Date('2026-12-31T23:30:00Z'))).toEqual({ years: 7, months: 7 });
  });

  it('does not know the time of a job held now without a moment to count to', () => {
    expect(durationOf('2019-06', undefined, null)).toBeNull();
  });

  it('counts whole years when a date has no month: from middle to middle, and at least one', () => {
    expect(durationOf('2015', '2019', null)).toEqual({ years: 4, months: 0 });
    expect(durationOf('2011', '2014', null)).toEqual({ years: 3, months: 0 });
    // August 2007 to the middle of 2008: under a year, rounded to one.
    expect(durationOf('2007-08', '2008', null)).toEqual({ years: 1, months: 0 });
    expect(durationOf('2018', '2018', null)).toEqual({ years: 1, months: 0 });
    expect(durationOf('2021', undefined, utc('2026-12-23'))).toEqual({ years: 5, months: 0 });
  });

  it('rounds to the nearest whole year, half a year and more up', () => {
    // From the middle of 2020: two years and a half, and a bit less.
    expect(durationOf('2020', '2022-12', null)).toEqual({ years: 2, months: 0 });
    expect(durationOf('2020', '2023-01', null)).toEqual({ years: 3, months: 0 });
    expect(durationOf('2021', '2023-03', null)).toEqual({ years: 2, months: 0 });
  });
});

describe('formatDuration', () => {
  it('writes years and months short as LinkedIn does, and in words', () => {
    expect(formatDuration({ years: 7, months: 7 })).toEqual({ short: '7 yrs 7 mos', long: '7 years 7 months' });
    expect(formatDuration({ years: 1, months: 1 })).toEqual({ short: '1 yr 1 mo', long: '1 year 1 month' });
    expect(formatDuration({ years: 4, months: 0 })).toEqual({ short: '4 yrs', long: '4 years' });
    expect(formatDuration({ years: 0, months: 8 })).toEqual({ short: '8 mos', long: '8 months' });
  });
});

describe('timeSpent', () => {
  it('writes the time spent in a job out, or nothing when it is not known', () => {
    expect(timeSpent('2015', '2019', null)).toEqual({ short: '4 yrs', long: '4 years' });
    expect(timeSpent('2019-06', undefined, utc('2026-12-23')))
      .toEqual({ short: '7 yrs 7 mos', long: '7 years 7 months' });
    expect(timeSpent('2019-06', undefined, null)).toBeNull();
  });
});
