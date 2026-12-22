import fs from 'fs';
import path from 'path';

export const repoRoot = path.resolve(__dirname, '../..');

// Every file under a folder, as absolute paths.
export const listFiles = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true })
  .flatMap((entry: fs.Dirent): string[] => {
    const fullPath = path.join(dir, entry.name);
    return entry.isDirectory() ? listFiles(fullPath) : [fullPath];
  });

/*
  Whether a file is there at a path relative to a folder, with the path's letter case exactly as on
  disk. A Mac finds 'Cover.png' for 'cover.png', but the Linux machine that builds the site does
  not: there the picture would just be missing.
*/
export const fileExists = (base: string, relativePath: string): boolean => {
  // A path from the root (of the site, or the disk) is not relative to anything here.
  if (relativePath.startsWith('/')) {
    return false;
  }
  let current = base;
  const found = relativePath.split('/').every((part: string): boolean => {
    if (part === '' || part === '.') {
      return true;
    }
    if (part === '..') {
      current = path.dirname(current);
      return true;
    }
    let entries: string[];
    try {
      entries = fs.readdirSync(current);
    } catch (e) {
      return false;
    }
    current = path.join(current, part);
    return entries.includes(part);
  });
  if (!found) {
    return false;
  }
  try {
    return fs.statSync(current).isFile();
  } catch (e) {
    // A link to a file that is not there.
    return false;
  }
};

/*
  The addresses that must keep working (the browser tests ask each one): tests/e2e/known-urls.txt,
  its lines that are not comments.
*/
export const knownAddresses: string[] = fs.readFileSync(path.join(repoRoot, 'tests/e2e/known-urls.txt'), 'utf8')
  .split('\n')
  .map((line: string) => line.trim())
  .filter((line: string) => line && !line.startsWith('#'));
