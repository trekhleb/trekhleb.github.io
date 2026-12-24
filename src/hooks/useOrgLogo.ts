import { graphql, useStaticQuery } from 'gatsby';
import { IGatsbyImageData } from 'gatsby-plugin-image';

type OrgLogosQuery = {
  allFile: {
    nodes: {
      relativePath: string,
      childImageSharp: { gatsbyImageData: IGatsbyImageData } | null,
    }[],
  },
};

/*
  An organization's logo for its tile on the experience page. From its own small list of the
  pictures in src/images/experience: the site's list of all its pictures is about 100 KB, which a
  page showing a few logos would otherwise download. One size, 132px wide (sharp in the largest
  tile, 48px, on a screen of 3 pixels a point: a logo takes up to 36px of it), with no placeholder
  before it.
*/
export const useOrgLogo = (srcPath?: string): IGatsbyImageData | undefined => {
  const data: OrgLogosQuery = useStaticQuery(graphql`
    query OrgLogosQuery {
      allFile(
        filter: {sourceInstanceName: {eq: "images"}, relativeDirectory: {eq: "experience"}}
      ) {
        nodes {
          relativePath
          childImageSharp {
            gatsbyImageData(
              layout: FULL_WIDTH,
              breakpoints: [132],
              formats: [AUTO],
              placeholder: NONE,
              quality: 95,
            )
          }
        }
      }
    }
  `);
  if (!srcPath) {
    return undefined;
  }
  const node = data.allFile.nodes.find((file) => file.relativePath === srcPath);
  return node?.childImageSharp?.gatsbyImageData;
};
