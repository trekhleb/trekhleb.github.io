import {
  describe, expect, it, onTestFinished, vi,
} from 'vitest';

import { fullYearsBetween, wait } from '../../src/utils/time';

const utc = (date: string): Date => new Date(`${date}T00:00:00Z`);

describe('fullYearsBetween', () => {
  it('counts whole years', () => {
    expect(fullYearsBetween(utc('2007-08-01'), utc('2026-09-27'))).toBe(19);
  });

  it('counts a year only once its anniversary is reached', () => {
    expect(fullYearsBetween(utc('2007-08-01'), utc('2026-07-31'))).toBe(18);
    expect(fullYearsBetween(utc('2007-08-01'), utc('2026-08-01'))).toBe(19);
  });

  // The build and every visitor's browser must get the same number. Half an hour either side of
  // the anniversary in UTC is already the next day far east of UTC and still the day before far
  // west of it, so counting in local time would give a different answer in those zones.
  it.each([
    ['UTC', 0], ['Pacific/Kiritimati', -14 * 60], ['Pacific/Honolulu', 10 * 60],
  ])('counts in UTC in any time zone (%s)', (zone: string, minutesBehindUTC: number) => {
    vi.stubEnv('TZ', zone);
    // The zone has taken effect (Node applies a new TZ at once, but not in every kind of worker).
    expect(new Date('2026-08-01T00:00:00Z').getTimezoneOffset()).toBe(minutesBehindUTC);
    expect(fullYearsBetween(utc('2007-08-01'), new Date('2026-07-31T23:30:00Z'))).toBe(18);
    expect(fullYearsBetween(utc('2007-08-01'), new Date('2026-08-01T00:30:00Z'))).toBe(19);
  });

  it('never goes below zero', () => {
    expect(fullYearsBetween(utc('2026-01-01'), utc('2020-01-01'))).toBe(0);
  });
});

describe('wait', () => {
  it('resolves after the given time, not before', async () => {
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });
    let done = false;
    wait(20).then(() => {
      done = true;
    });
    await vi.advanceTimersByTimeAsync(19);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(done).toBe(true);
  });
});
