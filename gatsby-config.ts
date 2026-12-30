import { GatsbyConfig } from 'gatsby';
import { GOOGLE_ANALYTICS_ID } from './src/config/analytics';
import { rssPath } from './src/constants/links';
import {
  metaFieldDescription,
  metaFieldSiteUrl,
  metaFieldTitle,
  siteMetadata,
} from './src/constants/siteMetadata';

// What the feed's queries give its serializer (below): the site's address, and every post.
type FeedQuery = {
  site: { siteMetadata: Record<string, string> },
  allMdx: {
    edges: {
      node: {
        fields: { slug: string },
        frontmatter: { title: string, date: string, summary: string },
      },
    }[],
  },
};
type FeedItem = Record<string, unknown>;

const gatsbyConfig: GatsbyConfig = {
  siteMetadata,

  flags: {
    // Use DEV_SSR to debug the SSR related issues locally (i.e. hydration related ones). On Node
    // 22.14 and later, `gatsby develop` with it on can take ~15 s to answer a page (Gatsby's 5.15
    // release notes): turn it off again after.
    DEV_SSR: false,
  },

  plugins: [
    // @see: https://www.gatsbyjs.com/plugins/gatsby-plugin-postcss/
    'gatsby-plugin-postcss',

    // @see: https://www.gatsbyjs.com/plugins/gatsby-plugin-image/
    'gatsby-plugin-image',

    // @see: https://www.gatsbyjs.com/plugins/gatsby-plugin-react-helmet/
    'gatsby-plugin-react-helmet',

    // @see: https://www.npmjs.com/package/gatsby-plugin-sharp
    'gatsby-plugin-sharp',

    // @see: https://www.gatsbyjs.com/plugins/gatsby-transformer-sharp/
    {
      resolve: 'gatsby-transformer-sharp',
      options: {
        // Suppress the "You can't use childImageSharp together with 02-demo.gif —
        // use publicURL instead." warning.
        checkSupportedExtensions: false,
      },
    },

    // @see: https://www.gatsbyjs.com/plugins/gatsby-source-filesystem/
    {
      resolve: 'gatsby-source-filesystem',
      options: {
        name: 'posts',
        path: `${__dirname}/src/posts`,
      },
    },

    // @see: https://www.gatsbyjs.com/plugins/gatsby-source-filesystem/
    {
      resolve: 'gatsby-source-filesystem',
      options: {
        name: 'images',
        path: `${__dirname}/src/images`,
      },
    },

    // @see: https://www.gatsbyjs.com/plugins/gatsby-plugin-mdx/
    {
      resolve: 'gatsby-plugin-mdx',
      options: {
        extensions: ['.md', '.mdx'],
        plugins: [],
        gatsbyRemarkPlugins: [
          // @see: https://www.gatsbyjs.com/plugins/gatsby-remark-images/
          {
            resolve: 'gatsby-remark-images',
            options: {
              maxWidth: 1000,
              linkImagesToOriginal: false,
            },
          },

          // @see: https://www.gatsbyjs.com/plugins/gatsby-remark-images-medium-zoom/
          {
            resolve: 'gatsby-remark-images-medium-zoom',
            options: {
              background: '#fff',
            },
          },

          // @see: https://www.gatsbyjs.com/plugins/gatsby-remark-autolink-headers/
          {
            resolve: 'gatsby-remark-autolink-headers',
            options: {
              isIconAfterHeader: true,
              className: 'gatsby-remark-autolink-header-anchor',
              // On a page opened at an anchor (/projects/x/#id) this plugin scrolls to it itself,
              // after Gatsby: keep the target clear of the sticky header, like scroll-padding-top
              // in global.css and ANCHOR_OFFSET in src/utils/scroll.ts (all 80px).
              offsetY: 80,
            },
          },

          // @see: https://www.gatsbyjs.com/plugins/gatsby-remark-prismjs/
          {
            resolve: 'gatsby-remark-prismjs',
            options: {
              showLineNumbers: false,
              aliases: {
                sh: 'shell',
                es6: 'javascript',
                js: 'javascript',
                env: 'bash',
                mdx: 'md',
                '.json': 'json',
              },
            },
          },

          // @see: https://www.gatsbyjs.com/plugins/gatsby-remark-copy-linked-files/?=gatsby-remark-copy-linked-files
          {
            resolve: 'gatsby-remark-copy-linked-files',
            options: {
              // Ignoring these file extensions since they should be recognized and handled
              // by the gatsby-transformer-sharp plugin.
              // @see: https://www.gatsbyjs.com/plugins/gatsby-transformer-sharp/#parsing-algorithm
              ignoreFileExtensions: ['png', 'jpg', 'jpeg', 'tiff', 'tif', 'webp'],
              // Save files like `02-demo.gif`
              // to `public/posts-assets/2a0039f3a61f4510f41678438e4c863a/02-demo.gif`
              destinationDir: (f: { name: string, hash: string }): string => `posts-assets/${f.hash}/${f.name}`,
            },
          },
        ],
      },
    },

    // @see: https://www.gatsbyjs.com/plugins/gatsby-plugin-google-gtag/
    {
      resolve: 'gatsby-plugin-google-gtag',
      options: {
        // You can add multiple tracking ids and a page-view event will be fired for all of them.
        trackingIds: [
          GOOGLE_ANALYTICS_ID,
        ],
      },
    },

    // @see: https://www.gatsbyjs.com/docs/how-to/adding-common-features/adding-an-rss-feed/
    {
      resolve: 'gatsby-plugin-feed',
      options: {
        query: `
          {
            site {
              siteMetadata {
                ${metaFieldTitle}
                ${metaFieldDescription}
                ${metaFieldSiteUrl}
                site_url: ${metaFieldSiteUrl}
              }
            }
          }
        `,
        feeds: [
          {
            serialize: ({ query: { site, allMdx } }: { query: FeedQuery }): FeedItem[] => {
              return allMdx.edges.map((edge: FeedQuery['allMdx']['edges'][number]): FeedItem => {
                const url = site.siteMetadata[metaFieldSiteUrl] + edge.node.fields.slug;
                return {
                  ...edge.node.frontmatter,
                  description: edge.node.frontmatter.summary,
                  date: edge.node.frontmatter.date,
                  url,
                  guid: url,
                  custom_elements: [{ 'content:encoded': edge.node.frontmatter.summary }],
                };
              });
            },
            query: `
              {
                allMdx(
                  filter: {internal: {contentFilePath: {regex: "/\\\\/src\\\\/posts\\\\//"}}},
                  sort: { fields: [frontmatter___date], order: DESC }
                ) {
                  edges {
                    node {
                      fields {
                        slug
                      }
                      frontmatter {
                        title
                        date
                        summary
                      }
                      internal {
                        contentFilePath
                      }
                    }
                  }
                }
              }
            `,
            output: rssPath,
            title: 'Trekhleb.dev RSS Feed',
          },
        ],
      },
    },

    // @see: https://www.gatsbyjs.com/plugins/gatsby-plugin-sitemap/
    {
      resolve: 'gatsby-plugin-sitemap',
      options: {
        // The pages shown once the newsletter form is sent. They say "noindex", so the sitemap must
        // not offer them to search engines. The page with the form itself, /subscribe/, stays in.
        excludes: ['/subscribe/confirm/', '/subscribe/thanks/'],
      },
    },
  ],
};

export default gatsbyConfig;
