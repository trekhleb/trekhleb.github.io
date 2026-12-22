import fs from 'fs';
import path from 'path';
import { compile } from '@mdx-js/mdx';
import matter from 'gray-matter';
import { describe, expect, it } from 'vitest';

import {
  fileExists, knownAddresses, listFiles, repoRoot,
} from './files';

/*
  The blog posts: src/posts/<year>/<slug>/index.md(x), each one page at /blog/<year>/<slug>/. They
  are read the way the build reads them: the frontmatter with gray-matter, the rest compiled as MDX
  (gatsby-plugin-mdx does that for .md posts too, where a stray "<" or "{" breaks the build).
  Neither TypeScript nor ESLint reads a post, so the components a post imports and uses are
  checked here.
*/

type Post = { file: string, dir: string, url: string, text: string };
type Frontmatter = { title?: unknown, summary?: unknown, cover?: unknown, date?: unknown };
// Where the MDX compiler stopped, and why.
type CompileError = { line?: number, column?: number, reason?: string };
// A node of the syntax tree MDX builds: links, pictures, HTML-like tags and import/export lines
// among them.
type TreeNode = {
  type: string,
  url?: string,
  name?: string | null,
  attributes?: { name?: string, value?: unknown }[],
  children?: TreeNode[],
  data?: { estree?: { body: Statement[] } },
};
// An import or export line of a post, as MDX reads it.
type Statement = {
  source?: { value?: unknown },
  specifiers?: { local: { name: string } }[],
  declaration?: { id?: { name: string }, declarations?: { id: { name?: string } }[] },
};

const postsDir = path.join(repoRoot, 'src/posts');
const posts: Post[] = listFiles(postsDir)
  .filter((file: string) => /[/\\]index\.mdx?$/.test(file))
  .sort()
  .map((file: string): Post => {
    const dir = path.dirname(file);
    return {
      file: path.relative(repoRoot, file),
      dir,
      url: `/blog/${path.relative(postsDir, dir).split(path.sep).join('/')}/`,
      text: fs.readFileSync(file, 'utf8'),
    };
  });

// The frontmatter and the text after it, or the reason the frontmatter cannot be read.
const parse = (post: Post): { frontmatter: Frontmatter, content: string } | string => {
  try {
    const { data, content } = matter(post.text, { language: 'yaml' });
    return { frontmatter: data, content };
  } catch (error) {
    return `${post.file}: frontmatter: ${(error as Error).message}`;
  }
};

// Whether a post's import finds its file: a path relative to the post, the extension optional.
const importFinds = (post: Post, source: string): boolean => ['', '.tsx', '.ts', '.jsx', '.js', '/index.tsx', '/index.ts', '/index.js']
  .some((ending: string) => fileExists(post.dir, `${source}${ending}`));

/*
  Compiles a post the way the build does, collecting on the way what it links to and shows (the
  targets of [links](…), ![pictures](…), [references]: … and src/href in HTML-like tags), and finds
  what would break the page: an import of a file that is not there, or a <Component> the post
  neither imports nor defines (the site's MDXProvider supplies only the pictures, `img`: Post.tsx).
  Also counts the imports and components it checked, so that a test can tell it saw them.
*/
type Compiled = { targets: string[], problems: string[], imports: number, components: number };
const compilePost = async (post: Post): Promise<Compiled> => {
  const targets: string[] = [];
  const problems: string[] = [];
  let imports = 0;
  const defined = new Set<string>();
  const used = new Set<string>();
  const collect = (node: TreeNode): void => {
    if (node.url) {
      targets.push(node.url);
    }
    (node.attributes || [])
      .filter((attribute) => ['src', 'href', 'poster'].includes(attribute.name || '') && typeof attribute.value === 'string')
      .forEach((attribute) => targets.push(attribute.value as string));
    (node.data?.estree?.body || []).forEach(({ source, specifiers, declaration }: Statement) => {
      if (typeof source?.value === 'string' && source.value.startsWith('.')) {
        imports += 1;
        if (!importFinds(post, source.value)) {
          problems.push(`${post.file}: imports ${source.value}, which is not there`);
        }
      }
      (specifiers || []).forEach((specifier) => defined.add(specifier.local.name));
      [declaration?.id?.name, ...(declaration?.declarations || []).map((item) => item.id.name)]
        .forEach((name) => name && defined.add(name));
    });
    // <Name> and <name.part> are components; <name> is an HTML tag.
    if (node.name && /^[A-Z]|\./.test(node.name)) {
      used.add(node.name.split('.')[0]);
    }
    (node.children || []).forEach(collect);
  };
  const parsed = parse(post);
  if (typeof parsed === 'string') {
    return {
      targets, problems: [parsed], imports, components: 0,
    };
  }
  // Blank lines stand in for the frontmatter, so the compiler's line numbers match the file's.
  const offset = post.text.length - parsed.content.length;
  const body = `${'\n'.repeat(post.text.slice(0, offset).split('\n').length - 1)}${parsed.content}`;
  try {
    await compile(body, { format: 'mdx', remarkPlugins: [() => (tree: TreeNode): void => collect(tree)] });
  } catch (error) {
    const { line, column, reason } = error as CompileError;
    return {
      targets, problems: [`${post.file}:${line}:${column} ${reason || error}`], imports, components: 0,
    };
  }
  used.forEach((name: string) => {
    if (!defined.has(name)) {
      problems.push(`${post.file}: uses <${name}>, which it neither imports nor defines`);
    }
  });
  return {
    targets, problems, imports, components: used.size,
  };
};

describe('blog posts', () => {
  it('finds the posts', () => {
    expect(posts.length).toBeGreaterThanOrEqual(40);
  });

  it('has no Markdown under src/posts but the posts themselves (each one a page of the site)', () => {
    // Every .md and .mdx there becomes a page, in the blog's list and the RSS feed: a notes.md or
    // README.md left in a post's folder would be published as an untitled post.
    const others = listFiles(postsDir)
      .filter((file: string) => /\.mdx?$/.test(file) && !/[/\\]index\.mdx?$/.test(file))
      .map((file: string) => path.relative(repoRoot, file));
    expect(others).toEqual([]);
  });

  it('gives every post a title, a summary, a cover that is there, and a date', () => {
    const problems = posts.flatMap((post: Post): string[] => {
      const parsed = parse(post);
      if (typeof parsed === 'string') {
        return [parsed];
      }
      const {
        title, summary, cover, date,
      } = parsed.frontmatter;
      // The blog lists the posts by date, newest first. YAML reads 2021-10-22 as a date; written
      // in quotes, it is text that Gatsby reads as one.
      const isDate = date instanceof Date
        || (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)));
      return [
        typeof title === 'string' && title.trim() ? '' : `${post.file}: no title`,
        typeof summary === 'string' && summary.trim() ? '' : `${post.file}: no summary`,
        isDate ? '' : `${post.file}: date "${date}" is not written as YYYY-MM-DD`,
        typeof cover === 'string' && fileExists(post.dir, cover) ? '' : `${post.file}: no cover at ${cover}`,
        // A picture the build can process (Sharp): a GIF or SVG cover would show nothing.
        typeof cover !== 'string' || /\.(png|jpe?g|webp|avif|tiff?)$/i.test(cover) ? '' : `${post.file}: cover ${cover} is not PNG, JPEG, WebP, AVIF or TIFF`,
      ];
    }).filter(Boolean);
    expect(problems).toEqual([]);
  });

  it('compiles every post as MDX, with the components it uses, and links to pictures, files and posts that are there', async () => {
    const postURLs = new Set(posts.map((post: Post) => post.url));
    const problems: string[] = [];
    // What the checks saw, across all the posts: none at all would mean they no longer see the
    // posts' imports, components and links (after an upgrade of the MDX compiler, say).
    const seen = { imports: 0, components: 0, targets: 0 };
    await Promise.all(posts.map(async (post: Post) => {
      const compiled = await compilePost(post);
      problems.push(...compiled.problems);
      seen.imports += compiled.imports;
      seen.components += compiled.components;
      seen.targets += compiled.targets.length;
      compiled.targets.forEach((target: string) => {
        let address = target.trim().replace(/^https?:\/\/(www\.)?trekhleb\.dev(?=\/)/i, '');
        if (/^(https?:|mailto:|tel:|data:|#|\/\/)/i.test(address)) {
          return;
        }
        [address] = address.split(/[?#]/);
        try {
          address = decodeURI(address);
        } catch (e) {
          // Kept as written.
        }
        if (address.startsWith('/blog/') && address !== '/blog/') {
          if (!postURLs.has(address.endsWith('/') ? address : `${address}/`)) {
            problems.push(`${post.file}: no post at ${target}`);
          }
        } else if (address && !address.startsWith('/')) {
          // A file next to the post, or another post's folder ("../other-post/").
          const isThere = address.endsWith('/')
            ? fileExists(post.dir, `${address}index.md`) || fileExists(post.dir, `${address}index.mdx`)
            : fileExists(post.dir, address);
          if (!isThere) {
            problems.push(`${post.file}: no file at ${target}`);
          }
        }
      });
    }));
    expect(problems.sort()).toEqual([]);
    expect(seen.imports, 'imports checked').toBeGreaterThan(0);
    expect(seen.components, 'components checked').toBeGreaterThan(0);
    expect(seen.targets, 'links and pictures checked').toBeGreaterThan(100);
  }, 30_000);

  it('lists every post among the addresses that must keep working (tests/e2e/known-urls.txt)', () => {
    const unlisted = posts.map((post: Post) => post.url)
      .filter((url: string) => !knownAddresses.includes(url));
    expect(unlisted, 'add these to tests/e2e/known-urls.txt').toEqual([]);
  });
});
