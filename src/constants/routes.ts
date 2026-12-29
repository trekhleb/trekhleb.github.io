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

// The pages that keep their list's sort or filters in the address (?sort=, ?type=, ?publisher=), so
// that Back and Forward go through the lists picked: see gatsby-node.ts, gatsby-browser.tsx and
// NavMenu.tsx.
const LIST_ROUTES: Route[] = [
  routes.projects,
  routes.publications,
];

export const isListPath = (pathname: string): boolean => (
  LIST_ROUTES.some((route) => pathname === `${route.path}/`)
);
