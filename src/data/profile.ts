import { Profile } from '../types/Profile';
import { socialLinks } from './socialLinks';

export const profile: Profile = {
  firstName: 'Oleksii',
  lastName: 'Trekhleb',
  position: 'Senior Software Engineer @ Uber',
  // First job: Web Studio Tochka, August 2007.
  careerStartDate: '2007-08-01',
  summary: [
    'Author of 190k ★️ js-algorithms GitHub repo',
    '8+ times on HackerNews homepage',
    '15+ years of full-stack experience',
  ],
  // Rendered as stats on the home page. Every number is derived from data (projectStars.json,
  // refreshed before each build, and publications.ts), so none goes stale.
  highlights: [
    {
      label: 'GitHub stars across all {projects} projects',
      totalStars: true,
      link: { url: '/projects/?sort=starsDesc', caption: 'Projects by stars' },
    },
    {
      label: 'GitHub stars on **javascript-algorithms** · {forks} forks · {contributors} contributors · translated into {translations} languages by volunteers',
      starsOfProject: 'javascript-algorithms',
      link: { url: 'https://github.com/trekhleb/javascript-algorithms', caption: 'javascript-algorithms on GitHub' },
    },
    {
      // Names instead of a count: a number here would have to match the publications page,
      // which also lists articles and citations; the best-known names say it at a glance.
      heading: 'Featured in',
      label: 'including {hackerNewsFrontPages} **Hacker News** front pages, {javascriptWeeklyIssues} **JavaScript Weekly** issues and **GitHub\'s Octoverse 2018** report',
      // Each logo opens one publication (its id in publications.ts): the first front page, 2018's
      // best-of issue, and otherwise a piece by others than me where there is one.
      logos: [
        { publication: 'hacker-news-2018-05-23' },
        { publication: 'techcrunch' },
        { publication: 'wikipedia' },
        { publication: 'mdn-2022' },
        // Named after its report: GitHub's "State of the Octoverse" 2018 ranked
        // javascript-algorithms second of the year's new open-source projects by stars in their
        // first 28 days.
        { publication: 'github-octoverse-2018', name: 'GitHub Octoverse' },
        { publication: 'javascript-weekly-417' },
        { publication: 'towards-data-science-2021-10-07' },
        { publication: 'kdnuggets-2024-04-10' },
        { publication: 'changelog-news-6' },
      ],
      link: { url: '/publications/', caption: 'All publications' },
    },
  ],
  avatar: {
    // srcPath: 'profile/avatar_500x500.jpg',
    srcPath: 'profile/avatar_500x500_v2.jpg',
    caption: 'Oleksii Trekhleb',
  },
  location: {
    name: 'San Francisco Bay Area • (from Ukraine)',
  },
  tags: [],
  socialLinks,
};
