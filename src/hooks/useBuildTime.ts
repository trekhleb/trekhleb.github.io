import { graphql, useStaticQuery } from 'gatsby';

type BuildTimeQuery = { siteBuildMetadata: { buildTime: string | null } | null };

/*
  When the site was built: the moment to count up to (the footer's year, the years of
  experience), the same in the page as built and as the browser draws it. A moment read from the
  visitor's clock differs from the built page's, and React then throws away the page it was given.
*/
export const useBuildTime = (): Date | null => {
  const data: BuildTimeQuery = useStaticQuery(graphql`
    query BuildTimeQuery {
      siteBuildMetadata {
        buildTime
      }
    }
  `);
  const buildTime = data.siteBuildMetadata?.buildTime;
  return buildTime ? new Date(buildTime) : null;
};
