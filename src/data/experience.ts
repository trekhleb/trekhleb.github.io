import { Experience } from '../types/Experience';

/*
  The experience page (/experience/): work, education and skills. Public information only: no
  contact details, and nothing internal to an employer (its figures, its people, its internal
  names, tools and designs, its clients). In the texts, **double asterisks** make a part bold
  (nothing else of Markdown), "{years}" is the years in software (counted from the earliest start
  date here), and "{stars:owner/repo}" a repository's GitHub stars (from the committed star
  counts, as the home page writes them: "197K").
*/
export const experience: Experience = {
  summary: [
    'Senior Software Engineer at Uber, focused on **AI/ML platforms** and **developer tools**; full-stack (TypeScript, Python, Node.js); {years} years in software.',
    'Creator of javascript-algorithms, one of the most-starred JavaScript repositories on GitHub (**{stars:trekhleb/javascript-algorithms} stars**); top-15 GitHub user by total stars (Gitstar, Oct 2026).',
  ],

  description: 'Oleksii Trekhleb\'s experience: Senior Software Engineer at Uber, focused on AI/ML platforms and developer tools; full-stack, with {years} years in software.',

  jobs: [
    {
      id: 'uber',
      company: 'Uber',
      url: 'https://www.uber.com',
      logo: { srcPath: 'experience/uber.png' },
      startDate: '2019-06',
      roles: [
        { title: 'Senior Software Engineer', startDate: '2021' },
        { title: 'Software Engineer', startDate: '2019-06', endDate: '2021' },
      ],
      teams: [
        {
          id: 'uber-av-labs',
          name: 'AV Labs',
          about: '',
          location: 'San Francisco Bay Area',
          startDate: '2025-07',
          highlights: ['Web tools for exploring and visualizing large-scale data.'],
        },
        {
          id: 'uber-michelangelo',
          name: 'Michelangelo',
          about: '',
          location: 'Amsterdam',
          startDate: '2023-08',
          endDate: '2025-06',
          highlights: ['Interfaces for machine learning and generative AI on Uber\'s ML platform; led a small frontend team.'],
        },
        {
          id: 'uber-growth',
          name: 'Growth',
          about: '',
          location: 'Amsterdam',
          startDate: '2021',
          endDate: '2023-07',
          highlights: ['Web tools for driver incentives.'],
        },
        {
          id: 'uber-driver-onboarding',
          name: 'Driver onboarding',
          about: '',
          location: 'Amsterdam',
          startDate: '2019-06',
          endDate: '2021',
          highlights: ['Took Uber Hero, the web app for signing up new drivers, from zero to production as the team\'s first frontend engineer.'],
        },
      ],
    },
    {
      id: 'epam',
      company: 'EPAM Systems',
      url: 'https://www.epam.com',
      logo: { srcPath: 'experience/epam.png' },
      location: 'Lviv, Ukraine',
      startDate: '2015',
      endDate: '2019',
      roles: [
        { title: 'Lead Software Engineer', startDate: '2017', endDate: '2019' },
        { title: 'Senior Software Engineer', startDate: '2015', endDate: '2017' },
      ],
      highlights: ['Led a small team on online checkout and payments; built a React Native app and mobile APIs.'],
    },
    {
      id: 'jysk',
      company: 'JYSK',
      url: 'https://jysk.com',
      logo: { srcPath: 'experience/jysk.png' },
      location: 'Kyiv, Ukraine',
      startDate: '2011',
      endDate: '2014',
      roles: [{ title: 'Drupal Developer', startDate: '2011', endDate: '2014' }],
      highlights: ['Helped build and launch the retailer\'s online store.'],
    },
    {
      id: 'siteprom',
      company: 'SiteProm',
      logo: { srcPath: 'experience/siteprom.png' },
      location: 'Kyiv, Ukraine',
      startDate: '2008',
      endDate: '2011',
      roles: [{ title: 'Co-founder', startDate: '2008', endDate: '2011' }],
      highlights: ['A web studio I ran with a friend.'],
      project: 'siteprom',
    },
    {
      id: 'web-studio-tochka',
      company: 'Web-studio Tochka',
      logo: { srcPath: 'experience/tochka.png' },
      location: 'Kyiv, Ukraine',
      startDate: '2007-08',
      endDate: '2008',
      roles: [{ title: 'Full-Stack Developer', startDate: '2007-08', endDate: '2008' }],
      highlights: ['Client websites and the studio\'s own CMS.'],
    },
  ],

  education: [
    {
      id: 'kharkiv-national-university-of-radioelectronics',
      kind: 'degree',
      logo: { srcPath: 'experience/nure.png' },
      school: 'Kharkiv National University of Radioelectronics',
      url: 'https://nure.ua',
      location: 'Kharkiv, Ukraine',
      endDate: '2007',
      degree: 'Master\'s degree with honors',
    },
    {
      id: 'coursera',
      kind: 'courses',
      school: 'Coursera',
      url: 'https://www.coursera.org',
      logo: { srcPath: 'experience/coursera.png' },
      startDate: '2018',
      endDate: '2019',
      degree: 'Certificates',
      details: ['Deep Learning Specialization (DeepLearning.AI)', 'Machine Learning (Stanford)'],
    },
  ],

  skills: [
    {
      area: 'Languages',
      items: ['TypeScript', 'JavaScript', 'Python', 'Go', 'SQL', 'PHP in earlier roles'],
    },
    {
      area: 'Frontend',
      items: ['React', 'Redux', 'React Query', 'GraphQL', 'Vite', 'Vitest', 'React Testing Library', 'Storybook', 'React Native', 'PWA', 'Schema-driven UI', 'Data visualization (Three.js, canvas, charts, maps)'],
    },
    {
      area: 'Backend & platform',
      items: ['Node.js', 'REST/RPC microservices', 'Streaming (WebSockets, HTTP range and chunked)', 'PostgreSQL', 'MySQL', 'Kafka', 'RabbitMQ', 'Docker', 'CI/CD', 'Monorepos'],
    },
    {
      area: 'AI/ML',
      items: ['LLM apps on Anthropic, OpenAI, and Google APIs (Vercel AI SDK, multi-model orchestration, streaming UIs)', 'Claude Code', 'MCP', 'RAG', 'TensorFlow/Keras/TF.js', 'Jupyter', 'ML from scratch'],
    },
  ],
};
