import path from 'path';
import { describe, expect, it } from 'vitest';

import { experience } from '../../src/data/experience';
import { profile } from '../../src/data/profile';
import { projects } from '../../src/data/projects';
import { DateString } from '../../src/types/Date';
import {
  careerStartDate, currentJob, currentRole, fillText, repoStars, starsPlaceholders, startOfDate,
} from '../../src/utils/experience';
import { plainText } from '../../src/utils/text';
import { resolveUsedByStats } from '../../src/utils/usedBy';
import { usedByStats } from '../../src/data/usedBy';
import { fileExists, repoRoot } from './files';

// The experience page's data (src/data/experience.ts): dates that read right, entries in order,
// pictures that are there, links that lead somewhere, and nothing private.

type Dated = { where: string, startDate?: DateString, endDate?: DateString };

const jobs = experience.jobs.map((job) => ({ ...job, where: job.company }));
const roles = experience.jobs.flatMap((job) => job.roles.map((role) => ({ ...role, where: `${job.company}: ${role.title}`, job })));
const teams = experience.jobs.flatMap((job) => (job.teams || []).map((team) => ({ ...team, where: `${job.company}: ${team.name}`, job })));
const education = experience.education.map((school) => ({ ...school, where: school.school }));
const everything: Dated[] = [...jobs, ...roles, ...teams, ...education];

const isDate = (date: string): boolean => {
  const match = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(date);
  if (!match) {
    return false;
  }
  const [, year, month, day] = match.map(Number);
  if (month && (month < 1 || month > 12)) {
    return false;
  }
  return !day || new Date(Date.UTC(year, month - 1, day)).getUTCDate() === day;
};

// The last moment of the period a date names: a job "until 2021" may have ended in December.
const endOfDate = (date: DateString): Date => {
  const [year, month, day] = date.split('-').map(Number);
  if (day) {
    return new Date(Date.UTC(year, month - 1, day + 1) - 1);
  }
  return month ? new Date(Date.UTC(year, month, 1) - 1) : new Date(Date.UTC(year + 1, 0, 1) - 1);
};

describe('experience', () => {
  it('writes every date as YYYY, YYYY-MM or YYYY-MM-DD, a real one', () => {
    const wrong = everything.flatMap((entry) => [entry.startDate, entry.endDate]
      .filter((date): date is string => typeof date === 'string' && !isDate(date))
      .map((date) => `${entry.where}: ${date}`));
    expect(wrong).toEqual([]);
  });

  it('ends nothing before it starts', () => {
    const backwards = everything
      .filter((entry) => entry.startDate && entry.endDate
        && endOfDate(entry.endDate) < startOfDate(entry.startDate))
      .map((entry) => `${entry.where}: ${entry.startDate} → ${entry.endDate}`);
    expect(backwards).toEqual([]);
  });

  it('runs one job at most to the present, with one title held now, and nothing else open-ended but its team', () => {
    expect(jobs.filter((job) => !job.endDate).length).toBeLessThanOrEqual(1);
    const job = currentJob(experience);
    if (job) {
      expect(job.roles.filter((role) => !role.endDate)).toHaveLength(1);
    }
    // A team, or a title, still going is one of the job held now.
    const openElsewhere = [...roles, ...teams]
      .filter((entry) => !entry.endDate && entry.job !== job)
      .map((entry) => entry.where);
    expect(openElsewhere).toEqual([]);
    expect(teams.filter((team) => !team.endDate).length).toBeLessThanOrEqual(1);
  });

  it('keeps every title and team within the dates of its job', () => {
    const outside = [...roles, ...teams].filter((entry) => {
      const starts = startOfDate(entry.startDate) < startOfDate(entry.job.startDate);
      const ends = entry.job.endDate
        && (!entry.endDate || endOfDate(entry.endDate) > endOfDate(entry.job.endDate));
      return starts || ends;
    }).map((entry) => entry.where);
    expect(outside).toEqual([]);
  });

  it('lists the jobs, the titles and the teams newest first, and degrees before courses', () => {
    const outOfOrder = (list: Dated[], key: (entry: Dated) => Date): string[] => list.slice(1)
      .filter((entry, index) => key(entry) > key(list[index]))
      .map((entry) => entry.where);
    const byStart = (entry: Dated): Date => startOfDate(entry.startDate || entry.endDate || '');
    expect(outOfOrder(jobs, byStart), 'jobs').toEqual([]);
    expect(experience.jobs.flatMap((job) => outOfOrder(job.roles.map((role) => ({ ...role, where: role.title })), byStart)), 'titles').toEqual([]);
    expect(experience.jobs.flatMap((job) => outOfOrder((job.teams || []).map((team) => ({ ...team, where: team.name })), byStart)), 'teams').toEqual([]);
    const kinds = experience.education.map((school) => school.kind);
    const firstCourse = kinds.indexOf('courses');
    expect(firstCourse === -1 || kinds.lastIndexOf('degree') < firstCourse, 'degrees, then courses').toBe(true);
  });

  it('gives every entry an anchor of its own, in the form of an address', () => {
    // The page's sections are anchors too (#work, #education, #skills).
    const sections = ['work', 'education', 'skills'];
    const ids = [...jobs, ...teams, ...education].map((entry) => entry.id);
    expect(ids.filter((id) => !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)), 'not in the form of an address').toEqual([]);
    expect(ids.filter((id, index) => ids.indexOf(id) !== index || sections.includes(id)), 'taken twice').toEqual([]);
  });

  it('has every logo it names, at exactly that path, as a picture the build can process', () => {
    const logos = [...jobs, ...education]
      .filter((entry) => entry.logo?.srcPath)
      .map((entry) => ({ where: entry.where, srcPath: entry.logo?.srcPath || '' }));
    expect(logos.length, 'logos named').toBeGreaterThan(0);
    // Where the logo tiles look for them (src/hooks/useOrgLogo.ts).
    expect(logos.filter((logo) => !/^experience\/[^/]+$/.test(logo.srcPath)).map((logo) => logo.where), 'not in src/images/experience').toEqual([]);
    const images = path.join(repoRoot, 'src/images');
    expect(logos.filter((logo) => !fileExists(images, logo.srcPath)).map((logo) => `${logo.where}: ${logo.srcPath}`), 'missing').toEqual([]);
    expect(logos.filter((logo) => !/\.(png|jpe?g|webp|avif|tiff?)$/i.test(logo.srcPath)).map((logo) => logo.where), 'not PNG, JPEG, WebP, AVIF or TIFF').toEqual([]);
  });

  it('links a job to a project of the site that is there', () => {
    const missing = jobs.filter((job) => job.project && !projects[job.project]).map((job) => `${job.where}: ${job.project}`);
    expect(missing).toEqual([]);
  });

  it('gives every website as a full https address', () => {
    const sites = [...jobs, ...education].filter((entry) => entry.url).map((entry) => entry.url || '');
    expect(sites.filter((url) => !/^https:\/\/[^\s/]+\.[a-z]{2,}/.test(url))).toEqual([]);
  });

  it('holds no contact details: no email address and no phone number', () => {
    const text = JSON.stringify(experience);
    expect(text.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) || [], 'email addresses').toEqual([]);
    // International (+1 555 010 0123) or North American ((555) 010-0123, 555-010-0123) numbers;
    // not years and counts in prose ("(2015 - 2019)", "10 000 000 users").
    const phones = /\+\d[\d ().-]{8,}\d|\(\d{3}\) ?\d{3}[ .-]\d{4}\b|\b\d{3}[.-]\d{3}[.-]\d{4}\b/g;
    expect(text.match(phones) || [], 'phone numbers').toEqual([]);
    expect('(2015 - 2019), 10 000 000 users, 2019 (2021'.match(phones), 'prose is not a phone').toBeNull();
    // (555-01xx: numbers reserved for fiction.)
    expect('+1 (555) 010-0123 or 555-010-0123'.match(phones), 'a phone is').toHaveLength(2);
  });

  it('marks bold only in the texts drawn with it, every marker paired', () => {
    const rich = [...experience.summary, ...(experience.highlights || []),
      ...jobs.flatMap((job) => job.highlights || []),
      ...teams.flatMap((team) => team.highlights)];
    expect(rich.filter((text) => text.split('**').length % 2 === 0), 'an unpaired marker').toEqual([]);
    expect(rich.filter((text) => text.includes('****')), 'an empty bold').toEqual([]);
    // Names, titles, dates, places, schools, skills and the description are drawn as they are.
    const plain = [experience.description,
      ...jobs.flatMap((job) => [job.company, job.location || '', ...job.roles.map((role) => role.title)]),
      ...teams.flatMap((team) => [team.name, team.about, team.location || '']),
      ...education.flatMap((school) => [school.school, school.degree, school.location || '', ...(school.details || [])]),
      ...experience.skills.flatMap((skill) => [skill.area, ...skill.items])];
    expect(plain.filter((text) => text.includes('**')), 'bold where it is not drawn').toEqual([]);
  });

  it('counts the stars only of repositories whose stars the site has', () => {
    const texts = [...experience.summary, ...(experience.highlights || []), experience.description,
      ...jobs.flatMap((job) => job.highlights || []), ...teams.flatMap((team) => team.highlights)];
    const repos = texts.flatMap(starsPlaceholders);
    expect(repos.filter((repo) => repoStars(repo) === null), 'not in projectStars.json').toEqual([]);
    expect(texts.filter((text) => /\{(?!years\}|stars:[\w.-]+\/[\w.-]+\})[^}]*\}/.test(text)), 'an unknown placeholder').toEqual([]);
  });

  it('counts the years in software from the first job', () => {
    const firstJob = experience.jobs[experience.jobs.length - 1];
    expect(careerStartDate(experience)).toBe(firstJob.startDate);
  });

  it('states the used-by numbers no higher than the home page counts them', () => {
    // The home page's numbers (src/data/usedBy.ts), counted from the projects' cards.
    const counted = Object.fromEntries(resolveUsedByStats(usedByStats, projects).map((resolved) => [
      usedByStats.find((stat) => stat.label === resolved.label)?.count, Number(resolved.value),
    ]));
    const words: Record<string, number> = {
      one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
    };
    const number = (written: string): number => words[written] ?? Number(written);
    const text = plainText((experience.highlights || []).join(' '));
    const stated: [string, RegExp][] = [
      ['works', /(\d+)\+? papers, theses, courses, and books/],
      ['countries', /from (\d+) countries/],
      ['products', /code runs in (\w+) products/],
    ];
    const higher = stated.flatMap(([count, pattern]) => {
      const match = pattern.exec(text);
      return match && number(match[1]) > counted[count] ? [`${count}: ${match[1]}, counted ${counted[count]}`] : [];
    });
    expect(higher).toEqual([]);
  });

  it('describes the page in about a search result\'s length, with the years written in', () => {
    const description = plainText(fillText(experience.description, 19));
    expect(experience.description).toContain('{years}');
    expect(description.length).toBeGreaterThanOrEqual(120);
    expect(description.length).toBeLessThanOrEqual(160);
    expect(experience.summary.join(' ')).toContain('{years}');
  });

  it('names the title held now, and where, in the introduction and the description', () => {
    const job = currentJob(experience);
    if (job) {
      const now = `${currentRole(job)?.title} at ${job.company}`;
      expect(experience.summary[0], 'the introduction').toContain(now);
      expect(experience.description, 'the description').toContain(now);
    }
  });

  it('gives the home page the title held now (its job title links to this page)', () => {
    const job = currentJob(experience);
    if (job) {
      expect(profile.position).toBe(`${currentRole(job)?.title} @ ${job.company}`);
    }
  });

  it('gives a job with one title that title throughout: its dates are the job\'s (shown once)', () => {
    const differ = jobs.filter((job) => job.roles.length === 1)
      .filter(({ roles: [role], startDate, endDate }) => (
        role.startDate !== startDate || role.endDate !== endDate
      ))
      .map((job) => job.where);
    expect(differ).toEqual([]);
  });

  it('lists skills, each once', () => {
    const items = experience.skills.flatMap((skill) => skill.items);
    expect(items.length).toBeGreaterThan(0);
    expect(items.filter((item, index) => items.indexOf(item) !== index)).toEqual([]);
    const empty = experience.skills.filter((skill) => !skill.items.length);
    expect(empty.map((skill) => skill.area)).toEqual([]);
  });
});
