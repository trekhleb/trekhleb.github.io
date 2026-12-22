import { defineConfig } from 'vitest/config';

// Unit tests (tests/unit: the code in src/utils) and content tests (tests/content: the site's data
// and posts). `npm test`, `npm run test:coverage`; the browser tests are Playwright's
// (playwright.config.ts).
export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/content/**/*.test.ts'],
    // Each file in a process of its own (the time-zone test sets the process's TZ).
    pool: 'forks',
    // Each test starts afresh: spies, stubbed globals and stubbed environment variables undone.
    restoreMocks: true,
    unstubGlobals: true,
    unstubEnvs: true,
    coverage: {
      provider: 'v8',
      // The logic the unit tests cover; the pages and components are covered by the browser tests.
      include: ['src/utils/**/*.ts'],
      reporter: ['text', 'html'],
    },
  },
});
