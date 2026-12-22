import { graphql, useStaticQuery } from 'gatsby';

type BuildYearQuery = { siteBuildMetadata: { buildTime: string | null } | null };

/*
  The year the site was built, for the footer's "©": the same in the page as built and as the
  browser draws it. A year read from the visitor's clock differs from the built page's on New
  Year's Day, until the next build, and React then throws away the page it was given.
*/
export const useBuildYear = (): number | null => {
  const data: BuildYearQuery = useStaticQuery(graphql`
    query BuildYearQuery {
      siteBuildMetadata {
        buildTime
      }
    }
  `);
  const buildTime = data.siteBuildMetadata?.buildTime;
  return buildTime ? new Date(buildTime).getUTCFullYear() : null;
};
