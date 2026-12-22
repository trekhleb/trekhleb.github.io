import { describe, expect, it } from 'vitest';

import { Projects } from '../../src/types/Project';
import { UsedByStat } from '../../src/types/UsedBy';
import { findUsedByProblems, getUsedByReferences, resolveUsedByStats } from '../../src/utils/usedBy';

const stats: UsedByStat[] = [
  { count: 'works', label: 'works' },
  { count: 'countries', label: 'countries', named: ['US'] },
  { count: 'products', label: 'products' },
];

const withCards = (achievements: unknown[]): Projects => (
  { demo: { id: 'demo', achievements } } as unknown as Projects
);

describe('resolveUsedByStats', () => {
  it('counts the works, the countries they come from, and the products still running', () => {
    const fixture = withCards([
      { id: 'paper', title: '', use: { kind: 'research', countries: ['US', 'KE'] } },
      { id: 'course', title: '', use: { kind: 'teaching', countries: ['US'] } },
      { id: 'app', title: '', use: { kind: 'software', countries: ['FR'] } },
      { id: 'old-app', title: '', use: { kind: 'software', countries: ['IT'], until: '2021-01' } },
      { id: 'press', title: '' },
    ]);
    expect(resolveUsedByStats(stats, fixture).map((stat) => stat.value)).toEqual(['2', '2', '1']);
  });

  it('leaves out a number that would be zero', () => {
    expect(resolveUsedByStats(stats, withCards([]))).toEqual([]);
  });
});

describe('findUsedByProblems', () => {
  it('flags a named country no work comes from, a country without a name, and one listed twice', () => {
    const fixture = withCards([
      // XX: a code no country has, so it never gets a name.
      { id: 'paper', title: '', use: { kind: 'research', countries: ['US', 'XX', 'US'] } },
    ]);
    const problems = findUsedByProblems([{ count: 'countries', label: 'countries', named: ['NZ'] }], fixture);
    expect(problems).toHaveLength(3);
    expect(problems.join('\n')).toMatch(/no name for XX/);
    expect(problems.join('\n')).toMatch(/lists US twice/);
    expect(problems.join('\n')).toMatch(/names NZ/);
  });
});

describe('getUsedByReferences', () => {
  it('lists the card each name links to, and where the name is', () => {
    const references = getUsedByReferences([{
      name: 'Columbia University',
      kind: 'research',
      note: '',
      achievement: { project: 'machine-learning-octave', id: 'columbia-nyspi' },
    }]);
    expect(references).toEqual([{
      project: 'machine-learning-octave',
      id: 'columbia-nyspi',
      from: 'src/data/usedBy.ts: "Columbia University"',
    }]);
  });
});
