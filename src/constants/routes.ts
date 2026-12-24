type Slug = 'home' | 'projects' | 'blog' | 'publications' | 'experience';

export type Route = {
  path: string;
  name: string;
};

type Routes = Record<Slug, Route>;

export const routes: Routes = {
  home: {
    path: '/',
    name: 'About',
  },
  projects: {
    path: '/projects',
    name: 'Projects',
  },
  blog: {
    path: '/blog',
    name: 'Blog',
  },
  publications: {
    path: '/publications',
    name: 'Publications',
  },
  // Not in the main navigation: linked from the home page (the job title, the years of
  // experience) and from the footer.
  experience: {
    path: '/experience',
    name: 'Experience',
  },
};

export const TOP_NAV: Route[] = [
  routes.projects,
  routes.blog,
  routes.publications,
];

export const FOOTER_NAV: Route[] = [];
