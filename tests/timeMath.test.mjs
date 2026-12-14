import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DOB,
  DEFAULT_TARGET_AGE,
  computeLifeMetrics,
  buildLifeGrid,
  diffCalendarBreakdown,
  diffCalendarDays,
  parseIsoDate,
} from '../src/timeMath.js';

test('parseIsoDate rejects malformed and non-existent dates', () => {
  assert.deepEqual(parseIsoDate('2001-06-16'), { year: 2001, month: 6, day: 16 });
  assert.throws(() => parseIsoDate('2001-02-29'));
  assert.throws(() => parseIsoDate('16-06-2001'));
});

test('total span from 2001-06-16 to 2061-06-16 equals 21,915 days (15 leap days)', () => {
  const birth = new Date(2001, 5, 16, 0, 0, 0);
  const target = new Date(2061, 5, 16, 0, 0, 0);
  assert.equal(diffCalendarDays(birth, target), 21915);
});

test('metrics on 2026-12-14 07:46:13 for DOB 2001-06-16 and target age 60', () => {
  const now = new Date(2026, 11, 14, 7, 46, 13);
  const m = computeLifeMetrics(DEFAULT_DOB, DEFAULT_TARGET_AGE, now);

  assert.equal(m.targetIso, '2061-06-16');
  assert.equal(m.isGoalReached, false);

  // Current age: 25 years, 5 months, 28 days
  assert.equal(m.ageNow.years, 25);
  assert.equal(m.ageNow.months, 5);
  assert.equal(m.ageNow.days, 28);

  // Remaining breakdown to 2061-06-16 00:00:00 from 2026-12-14 07:46:13:
  // +47s -> 07:47, +13m -> 08:00, +16h -> Dec 15 00:00, +1d -> Dec 16, +6m -> Jun 16, +34y -> 2061-06-16
  assert.equal(m.remaining.years, 34);
  assert.equal(m.remaining.months, 6);
  assert.equal(m.remaining.days, 1);
  assert.equal(m.remaining.hours, 16);
  assert.equal(m.remaining.minutes, 13);
  assert.equal(m.remaining.seconds, 47);

  // Calendar days between 2026-12-14 and 2061-06-16
  assert.equal(m.remainingCalendarDays + m.elapsedCalendarDays, 21915);
  assert.equal(m.remainingFullWeeks * 7 + m.remainingWeekRemainderDays, m.remainingCalendarDays);

  // Remaining birthdays: 2027..2061 inclusive => 35 birthdays
  assert.equal(m.remainingBirthdays, 35);
});

test('metrics exactly on 60th birthday return zero remaining and goal reached', () => {
  const targetMorning = new Date(2061, 5, 16, 0, 0, 0);
  const m = computeLifeMetrics('2001-06-16', 60, targetMorning);
  assert.equal(m.isGoalReached, true);
  assert.equal(m.remainingCalendarDays, 0);
  assert.equal(m.remainingFullWeeks, 0);
  assert.equal(m.remaining.years, 0);
  assert.equal(m.percentLived, 100);
});

test('leap-year Feb 29 DOB clamps cleanly to Feb 28 on non-leap target year', () => {
  const now = new Date(2026, 0, 1, 12, 0, 0);
  const m = computeLifeMetrics('2000-02-29', 60, now);
  // 2060 is a leap year so Feb 29 exists
  assert.equal(m.targetIso, '2060-02-29');

  const m61 = computeLifeMetrics('2000-02-29', 61, now);
  // 2061 is not a leap year -> clamped to Feb 28
  assert.equal(m61.targetIso, '2061-02-28');
});

test('diffCalendarBreakdown borrows days cleanly across month boundaries', () => {
  const from = new Date(2026, 2, 31, 0, 0, 0); // Mar 31
  const to = new Date(2026, 4, 1, 0, 0, 0); // May 1
  const diff = diffCalendarBreakdown(from, to);
  // From Mar 31 -> Apr 30 (1 month) + 1 day -> May 1 (or Apr has 30 days)
  assert.equal(diff.years, 0);
  assert.equal(diff.months, 1);
  assert.equal(diff.days, 1);
});

test('buildLifeGrid creates 60 rows of 52 weeks with single current week', () => {
  const now = new Date(2026, 11, 14, 7, 46, 13);
  const grid = buildLifeGrid('2001-06-16', 60, now);
  assert.equal(grid.rows.length, 60);
  assert.equal(grid.totalCells, 3120);
  assert.equal(grid.currentAge, 25);
  assert.ok(grid.currentWeek >= 0 && grid.currentWeek < 52);

  let currentCount = 0;
  for (const row of grid.rows) {
    assert.equal(row.weeks.length, 52);
    for (const w of row.weeks) {
      if (w.status === 'current') currentCount += 1;
    }
  }
  assert.equal(currentCount, 1);
});
