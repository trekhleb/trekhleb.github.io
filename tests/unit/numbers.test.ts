import { describe, expect, it } from 'vitest';

import { numberToConciseString, numberToHeadlineString, pluralize } from '../../src/utils/numbers';

describe('numberToConciseString', () => {
  it('keeps numbers below a thousand as they are', () => {
    expect(numberToConciseString(0)).toBe('0');
    expect(numberToConciseString(999)).toBe('999');
  });

  it('writes thousands with one decimal, dropping a ".0"', () => {
    expect(numberToConciseString(1000)).toBe('1K');
    expect(numberToConciseString(1500)).toBe('1.5K');
    expect(numberToConciseString(12345)).toBe('12.3K');
    expect(numberToConciseString(190000)).toBe('190K');
  });
});

describe('numberToHeadlineString', () => {
  it('rounds to whole thousands from 100K, and is concise below', () => {
    expect(numberToHeadlineString(257186)).toBe('257K');
    expect(numberToHeadlineString(299500)).toBe('300K');
    expect(numberToHeadlineString(12345)).toBe('12.3K');
    expect(numberToHeadlineString(43)).toBe('43');
  });
});

describe('pluralize', () => {
  it('uses the singular for one only', () => {
    expect(pluralize(1, 'project')).toBe('1 project');
    expect(pluralize(0, 'project')).toBe('0 projects');
    expect(pluralize(17, 'project')).toBe('17 projects');
  });

  it('takes an irregular plural', () => {
    expect(pluralize(2, 'country', 'countries')).toBe('2 countries');
    expect(pluralize(1, 'country', 'countries')).toBe('1 country');
  });
});
