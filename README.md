# trekhleb.dev

[![CI](https://github.com/trekhleb/trekhleb.github.io/actions/workflows/CI.yml/badge.svg?branch=master)](https://github.com/trekhleb/trekhleb.github.io/actions/workflows/CI.yml?query=branch%3Amaster)

![trekhleb.dev](https://trekhleb.dev/static-assets/images/site-meta-image-01.png)

Source code of my personal website, [trekhleb.dev](https://trekhleb.dev). I'm Oleksii, a full-stack software engineer and a lifelong learner, building software since 2007. What I enjoy most is taking a complex technical idea, digging into it until it feels simple, and distilling it into something minimal, visual, and interactive. The site collects my open-source [projects](https://trekhleb.dev/projects/), [articles](https://trekhleb.dev/blog/) about learning, life, web development, and machine learning, and [publications](https://trekhleb.dev/publications/) about my work.

## Development

The website is built on [Gatsby](https://www.gatsbyjs.com/). See the [Gatsby cheat-sheet](https://www.gatsbyjs.com/gatsby-cheat-sheet.pdf) for development hints.

### Running the project locally

Install the Node version the project uses (Node 22, from `.nvmrc`), and switch to it. Once:

```bash
nvm install
```

Then in each new terminal (or make it the default: `nvm alias default 22`):

```bash
nvm use
```

Install dependencies (exactly the versions in `package-lock.json`, as CI does):

```bash
npm ci
```

To run the project locally in development mode on [http://localhost:8000](http://localhost:8000):

```bash
npm run develop
```

View GraphiQL, an in-browser IDE, to explore your site's data and schema on [http://localhost:8000/___graphql](https://localhost:8000/___graphql)

To build the production version of the project:

```bash
npm run build
```

Serve the production build for testing on [http://localhost:9000](http://localhost:9000):

```bash
npm run serve
```

To do ESLint and Type checking:

```bash
npm run lint
npm run type
```

To fix the Lint errors run:

```bash
npm run lint -- --fix
```

To run the tests:

```bash
# Unit and content tests (Vitest): the code in src/utils, the data and every post.
npm test
npm run test:coverage

# Browser tests (Playwright) of the built site, in Chrome, Safari and Firefox, desktop and phone.
# --ignore-scripts builds with the star counts in the repo, as pull requests do in CI, instead of
# fetching fresh ones from GitHub. A build takes a while: every picture is processed.
npx playwright install
npm run build --ignore-scripts && npm run test:e2e

# One file, in one browser; and the report of the last run, with a trace of each failure.
npm run test:e2e -- tests/e2e/blog.spec.ts --project=desktop
npx playwright show-report
```

`npm run test:coverage` writes its report to `coverage/`.

Before an upgrade, `npm run test:visual` compares every page with a reference build, pixel by pixel: see `playwright.visual.config.ts`.

### Working with icons

Use [react-icons.github.io](https://react-icons.github.io/react-icons) to search for available icons.

### Styling components

Use [tailwindcss.com](https://tailwindcss.com) to search for available CSS classes.

### Deployment

CI (`.github/workflows/CI.yml`) deploys `master` to GitHub Pages once the site has passed its tests: on every push, and on demand (the Actions tab, CI, "Run workflow"). `.github/workflows/daily.yml` runs it every day too, with fresh star counts; after 60 days without a push GitHub turns that daily run off, and the Actions tab offers to turn it back on. The repository's Settings → Pages → Source must be "GitHub Actions".

### Custom Domain Support

The site is served on the custom domain [trekhleb.dev](https://trekhleb.dev) set in the repository's Settings → Pages. `static/CNAME` names the same domain in the build, where the tests check it. For more details read [this](https://docs.github.com/en/free-pro-team@latest/github/working-with-github-pages/configuring-a-custom-domain-for-your-github-pages-site).
