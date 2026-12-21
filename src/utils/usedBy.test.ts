import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { Projects } from '../types/Project';
import { UsedByStat } from '../types/UsedBy';
import { projects } from '../data/projects';
import { usedByStats } from '../data/usedBy';
import { findUsedByProblems, resolveUsedByStats } from './usedBy';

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
    assert.deepEqual(resolveUsedByStats(stats, fixture).map((stat) => stat.value), ['2', '2', '1']);
  });

  it('leaves out a number that would be zero', () => {
    assert.deepEqual(resolveUsedByStats(stats, withCards([])), []);
  });
});

describe('findUsedByProblems', () => {
  it('flags a named country no work comes from, a country without a name, and one listed twice', () => {
    const fixture = withCards([
      { id: 'paper', title: '', use: { kind: 'research', countries: ['US', 'JP', 'US'] } },
    ]);
    const problems = findUsedByProblems([{ count: 'countries', label: 'countries', named: ['NZ'] }], fixture);
    assert.equal(problems.length, 3);
    assert.match(problems.join('\n'), /no name for JP/);
    assert.match(problems.join('\n'), /lists US twice/);
    assert.match(problems.join('\n'), /names NZ/);
  });

  it('finds nothing wrong with the site\'s tags and labels', () => {
    assert.deepEqual(findUsedByProblems(usedByStats, projects), []);
    assert.equal(resolveUsedByStats(usedByStats, projects).length, usedByStats.length);
  });
});
