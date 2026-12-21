// eslint-disable-next-line import/no-extraneous-dependencies
import { createFilePath } from 'gatsby-source-filesystem';
import { CreateNodeArgs, CreatePagesArgs } from 'gatsby';
import * as path from 'path';
import { routes } from './src/constants/routes';
import {
  AchievementReference,
  findAchievementAnchorProblems,
  findAchievementDateProblems,
  projectMapToArray,
} from './src/utils/project';
import { findPublicationAnchorProblems, PublicationReference } from './src/utils/publication';
import { findUsedByProblems } from './src/utils/usedBy';
import { projects } from './src/data/projects';
import { publications } from './src/data/publications';
import { profile } from './src/data/profile';
import { usedByEntities, usedByStats } from './src/data/usedBy';
import { Project } from './src/types/Project';
import { Highlight } from './src/types/Profile';
import { UsedByEntity } from './src/types/UsedBy';

export function onCreateNode(args: CreateNodeArgs): void {
  // Create a slug field for markdown post nodes.
  const { actions, node, getNode } = args;
  const { createNodeField } = actions;
  if (node.internal.type === 'Mdx') {
    const slug = createFilePath({ node, getNode });
    createNodeField({
      node,
      name: 'slug',
      value: routes.blog.path + slug,
    });
  }
}

export type PostNavItem = {
  slug: string,
  title: string,
};

type CreatePostPagesNode = {
  fields: { slug: string },
  internal: { contentFilePath: string },
  frontmatter: { title: string },
};

type CreatePostPagesQuery = {
  data?: {
    allMdx?: {
      nodes?: CreatePostPagesNode[],
    },
  },
};

async function createPostPages(args: CreatePagesArgs): Promise<void> {
  const { actions, graphql } = args;
  const { createPage } = actions;
  const result: CreatePostPagesQuery = await graphql(`
    query CreatePostPagesQuery {
      allMdx(
        filter: {internal: {contentFilePath: {regex: "/\\/src\\/posts\\//"}}},
        sort: {frontmatter: {date: DESC}},
      ) {
        nodes {
          fields {
            slug
          }
          internal {
            contentFilePath
          }
          frontmatter {
            title
          }
        }
      }
    }
  `);

  const nodes: CreatePostPagesNode[] = result?.data?.allMdx?.nodes || [];

  const toNavItem = (node: CreatePostPagesNode | undefined): PostNavItem | null => {
    if (!node) {
      return null;
    }
    return { slug: node.fields.slug, title: node.frontmatter.title };
  };

  nodes.forEach((node: CreatePostPagesNode, index: number) => {
    createPage({
      path: node.fields.slug,
      component: `${path.resolve('./src/templates/Post.tsx')}?__contentFilePath=${node.internal.contentFilePath}`,
      context: {
        // Data passed to context is available in page queries as GraphQL variables.
        slug: node.fields.slug,
        // Neighbouring posts (the list is sorted newest first) for the previous/next navigation.
        newerPost: toNavItem(nodes[index - 1]),
        olderPost: toNavItem(nodes[index + 1]),
      },
    });
  });
}

async function createProjectPages(args: CreatePagesArgs): Promise<void> {
  const { actions } = args;
  const { createPage } = actions;
  projectMapToArray(projects).forEach((project: Project) => {
    createPage({
      path: `${routes.projects.path}/${project.id}`,
      component: path.resolve('./src/templates/Project.tsx'),
      context: {
        projectID: project.id,
      },
    });
  });
}

// Achievements and publications are linked to by their ids (/projects/<project>/#<id> from the home
// page's "Used and cited by", /publications/#<id> from its "Featured in" logos): a malformed or
// duplicate id, or a link to one that is not there, fails the build (`gatsby develop` reports it
// when it starts), so no link ships that lands nowhere.
function checkAnchors(args: CreatePagesArgs): void {
  const achievementReferences: AchievementReference[] = usedByEntities.map(
    (entity: UsedByEntity) => ({
      ...entity.achievement,
      from: `src/data/usedBy.ts: "${entity.name}"`,
    }),
  );
  const publicationReferences: PublicationReference[] = [];
  (profile.highlights || []).forEach((highlight: Highlight) => {
    (highlight.logos || []).forEach((logo) => publicationReferences.push({
      id: logo.publication,
      from: `src/data/profile.ts: a "${highlight.heading || highlight.label}" logo`,
    }));
  });
  const problems: string[] = [
    ...findAchievementAnchorProblems(projects, achievementReferences),
    ...findPublicationAnchorProblems(publications, publicationReferences),
  ];
  if (problems.length) {
    args.reporter.panicOnBuild(`Anchors:\n  ${problems.join('\n  ')}`);
  }
}

// The "Used and cited by" numbers are counted from the cards' tags, but the countries' label names
// some by hand ("among them the US, UK…"). One that no tagged work comes from fails the build, so
// the label never names a country the number does not count; so does a tag's country with no name
// for the cards to show, or one a tag lists twice.
function checkUsedBy(args: CreatePagesArgs): void {
  const problems = findUsedByProblems(usedByStats, projects);
  if (problems.length) {
    args.reporter.panicOnBuild(`Used and cited by:\n  ${problems.join('\n  ')}`);
  }
}

// The project pages sort achievements by date as text, so a date not written as a zero-padded
// YYYY, YYYY-MM or YYYY-MM-DD fails the build rather than land a card out of place.
function checkAchievementDates(args: CreatePagesArgs): void {
  const problems = findAchievementDateProblems(projects);
  if (problems.length) {
    args.reporter.panicOnBuild(`Achievement dates:\n  ${problems.join('\n  ')}`);
  }
}

export async function createPages(args: CreatePagesArgs): Promise<void> {
  checkAnchors(args);
  checkUsedBy(args);
  checkAchievementDates(args);
  await createPostPages(args);
  await createProjectPages(args);
}
