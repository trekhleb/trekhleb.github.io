import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { Achievement } from '../types/Achievement';
import { Projects } from '../types/Project';
import { projects } from '../data/projects';
import {
  findAchievementAnchorProblems, findAchievementDateProblems, sortAchievements,
} from './project';

const card = (id: string, date?: string, used = false): Achievement => ({
  id,
  title: id,
  date,
  use: used ? { kind: 'research', countries: [] } : undefined,
});

const ids = (cards: Achievement[]): string => cards.map((achievement) => achievement.id).join(' ');

describe('sortAchievements', () => {
  // 'y' is dated by its year only, 'u' shows the work used, 'none' has no date.
  const cards = [
    card('b', '2019-03-01'), card('none'), card('a', '2018-05-23'), card('y', '2018'),
    card('u', '2018-06-01', true),
  ];

  it('puts the oldest first, a year as its end, and an undated card last', () => {
    assert.equal(ids(sortAchievements(cards, 'oldest')), 'a u y b none');
  });

  it('puts the newest first, an undated card still last', () => {
    assert.equal(ids(sortAchievements(cards, 'newest')), 'b y u a none');
  });

  it('puts the used and cited cards first, each group newest first', () => {
    assert.equal(ids(sortAchievements(cards, 'usedFirst')), 'u b y a none');
  });

  it('keeps the data\'s order for cards that tie, and leaves the list it is given alone', () => {
    assert.equal(ids(sortAchievements([card('x', '2020-01-01'), card('w', '2020-01-01')], 'newest')), 'x w');
    assert.equal(ids(cards), 'b none a y u');
  });
});

describe('findAchievementDateProblems', () => {
  it('accepts a zero-padded year, month or day, and flags anything else', () => {
    const fixture = {
      demo: {
        id: 'demo',
        achievements: [
          card('day', '2020-07-02'), card('month', '2020-07'), card('year', '2020'),
          card('unpadded', '2020-7-2'),
          { ...card('ended'), use: { kind: 'software', countries: [], until: '21-01' } },
        ],
      },
    } as unknown as Projects;
    const problems = findAchievementDateProblems(fixture);
    assert.equal(problems.length, 2);
    assert.match(problems[0], /#unpadded: '2020-7-2'/);
    assert.match(problems[1], /#ended: '21-01'/);
  });

  it('finds nothing wrong with the site\'s achievements', () => {
    assert.deepEqual(findAchievementDateProblems(projects), []);
    assert.deepEqual(findAchievementAnchorProblems(projects), []);
  });
});
