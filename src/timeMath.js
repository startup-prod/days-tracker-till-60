/**
 * Pure, dependency-free date and future-optimising projection math.
 * Uses local calendar components and UTC-noon normalization for day counts
 * so Daylight Saving Time transitions never introduce off-by-one day errors.
 */

export const MS_PER_SECOND = 1000;
export const MS_PER_MINUTE = 60 * MS_PER_SECOND;
export const MS_PER_HOUR = 60 * MS_PER_MINUTE;
export const MS_PER_DAY = 24 * MS_PER_HOUR;

export const DEFAULT_DOB = '2001-06-16';
export const DEFAULT_TARGET_AGE = 60;

/**
 * Parse an ISO date string (YYYY-MM-DD) into numeric parts.
 * Throws if invalid.
 */
export function parseIsoDate(isoDate) {
  if (typeof isoDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate.trim())) {
    throw new Error(`Invalid ISO date string: "${isoDate}". Expected YYYY-MM-DD.`);
  }
  const [year, month, day] = isoDate.trim().split('-').map(Number);
  const probe = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    throw new Error(`Non-existent calendar date: "${isoDate}".`);
  }
  return { year, month, day };
}

/**
 * Return the number of days in a given (year, month 1..12).
 */
export function daysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

/**
 * Add years to a { year, month, day } date, clamping Feb 29 to Feb 28 on non-leap years.
 */
export function addYearsClamped({ year, month, day }, yearsToAdd) {
  const targetYear = year + yearsToAdd;
  const maxDay = daysInMonth(targetYear, month);
  return {
    year: targetYear,
    month,
    day: Math.min(day, maxDay),
  };
}

/**
 * Create a local Date at 00:00:00.000 for { year, month, day }.
 */
export function toLocalMidnight({ year, month, day }) {
  return new Date(year, month - 1, day, 0, 0, 0, 0);
}

/**
 * Compute whole calendar day difference between two local Dates using UTC-noon.
 */
export function diffCalendarDays(startDate, endDate) {
  const startUtc = Date.UTC(
    startDate.getFullYear(),
    startDate.getMonth(),
    startDate.getDate(),
    12,
    0,
    0
  );
  const endUtc = Date.UTC(
    endDate.getFullYear(),
    endDate.getMonth(),
    endDate.getDate(),
    12,
    0,
    0
  );
  return Math.round((endUtc - startUtc) / MS_PER_DAY);
}

/**
 * Add months to a local Date, preserving time-of-day and clamping day to the target month's length.
 */
export function addMonthsClamped(date, monthsToAdd) {
  const totalMonths = date.getFullYear() * 12 + date.getMonth() + monthsToAdd;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonthIndex = ((totalMonths % 12) + 12) % 12; // 0..11
  const maxDay = daysInMonth(targetYear, targetMonthIndex + 1);
  return new Date(
    targetYear,
    targetMonthIndex,
    Math.min(date.getDate(), maxDay),
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
    date.getMilliseconds()
  );
}

/**
 * Exact calendar breakdown (years, months, days, hours, minutes, seconds)
 * from `fromDate` to `toDate` via forward calendar stepping.
 * Returns all zeros if `fromDate >= toDate`.
 */
export function diffCalendarBreakdown(fromDate, toDate) {
  if (fromDate >= toDate) {
    return {
      years: 0,
      months: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isComplete: true,
    };
  }

  let years = toDate.getFullYear() - fromDate.getFullYear();
  let cursor = addMonthsClamped(fromDate, years * 12);
  if (cursor > toDate) {
    years -= 1;
    cursor = addMonthsClamped(fromDate, years * 12);
  }

  let months =
    (toDate.getFullYear() - cursor.getFullYear()) * 12 +
    (toDate.getMonth() - cursor.getMonth());
  let monthCursor = addMonthsClamped(cursor, months);
  if (monthCursor > toDate) {
    months -= 1;
    monthCursor = addMonthsClamped(cursor, months);
  }

  const remainingMs = Math.max(0, toDate.getTime() - monthCursor.getTime());
  // Use calendar days for day count to stay immune to DST 23h/25h transitions
  let days = diffCalendarDays(monthCursor, toDate);
  let dayCursor = new Date(
    monthCursor.getFullYear(),
    monthCursor.getMonth(),
    monthCursor.getDate() + days,
    monthCursor.getHours(),
    monthCursor.getMinutes(),
    monthCursor.getSeconds(),
    monthCursor.getMilliseconds()
  );
  if (dayCursor > toDate) {
    days -= 1;
    dayCursor = new Date(
      monthCursor.getFullYear(),
      monthCursor.getMonth(),
      monthCursor.getDate() + days,
      monthCursor.getHours(),
      monthCursor.getMinutes(),
      monthCursor.getSeconds(),
      monthCursor.getMilliseconds()
    );
  }

  const subDayMs = Math.max(0, toDate.getTime() - dayCursor.getTime());
  const hours = Math.floor(subDayMs / MS_PER_HOUR);
  const minutes = Math.floor((subDayMs % MS_PER_HOUR) / MS_PER_MINUTE);
  const seconds = Math.floor((subDayMs % MS_PER_MINUTE) / MS_PER_SECOND);

  return {
    years,
    months,
    days,
    hours,
    minutes,
    seconds,
    isComplete: false,
  };
}

/**
 * Count how many Saturday+Sunday weekend pairs (or weekend days) remain
 * between `fromDate` (inclusive of today if Sat/Sun) and `targetDate` (exclusive).
 */
export function countRemainingWeekends(fromDate, targetDate) {
  const totalDays = Math.max(0, diffCalendarDays(fromDate, targetDate));
  if (totalDays === 0) return 0;

  const fullWeeks = Math.floor(totalDays / 7);
  const extraDays = totalDays % 7;
  const startDow = fromDate.getDay(); // 0 = Sun, 6 = Sat

  // Count Saturdays as a crisp proxy for "weekends remaining"
  let extraSaturdays = 0;
  for (let i = 0; i < extraDays; i += 1) {
    if ((startDow + i) % 7 === 6) {
      extraSaturdays += 1;
    }
  }
  return fullWeeks + extraSaturdays;
}

/**
 * Count remaining birthdays between `now` and `targetAge` (inclusive of the target birthday).
 */
export function countRemainingBirthdays(dobParts, targetAge, now = new Date()) {
  let count = 0;
  const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  for (let age = 1; age <= targetAge; age += 1) {
    const bday = toLocalMidnight(addYearsClamped(dobParts, age));
    if (bday > todayMid) {
      count += 1;
    }
  }
  return count;
}

/**
 * Compute full tracking snapshot for a user's DOB, target age, and current timestamp.
 */
export function computeLifeMetrics(dobIso = DEFAULT_DOB, targetAge = DEFAULT_TARGET_AGE, now = new Date()) {
  const safeTargetAge = Math.max(1, Math.min(120, Math.round(Number(targetAge) || DEFAULT_TARGET_AGE)));
  const dobParts = parseIsoDate(dobIso);
  const birthDate = toLocalMidnight(dobParts);
  const targetParts = addYearsClamped(dobParts, safeTargetAge);
  const targetDate = toLocalMidnight(targetParts);

  const totalSpanDays = Math.max(1, diffCalendarDays(birthDate, targetDate));
  const rawRemainingMs = Math.max(0, targetDate.getTime() - now.getTime());
  const isGoalReached = now.getTime() >= targetDate.getTime();
  const isNotBornYet = now.getTime() < birthDate.getTime();

  const remainingCalendarDays = isGoalReached ? 0 : Math.max(0, diffCalendarDays(now, targetDate));
  const elapsedCalendarDays = isNotBornYet
    ? 0
    : Math.min(totalSpanDays, Math.max(0, diffCalendarDays(birthDate, now)));

  // Exact fractional metrics using actual elapsed vs remaining milliseconds for live precision
  const totalSpanMs = Math.max(1, targetDate.getTime() - birthDate.getTime());
  const elapsedMs = Math.min(totalSpanMs, Math.max(0, now.getTime() - birthDate.getTime()));

  const remainingExactDays = rawRemainingMs / MS_PER_DAY;
  const remainingWeeksExact = remainingExactDays / 7;
  const remainingFullWeeks = Math.floor(remainingCalendarDays / 7);
  const remainingWeekRemainderDays = remainingCalendarDays % 7;

  // Approximate decimal years left using average span per year (accounts for leap years across span)
  const avgDaysPerYear = totalSpanDays / safeTargetAge;
  const remainingYearsExact = remainingExactDays / avgDaysPerYear;

  const remaining = diffCalendarBreakdown(now, targetDate);
  const ageNow = isNotBornYet
    ? { years: 0, months: 0, days: 0 }
    : diffCalendarBreakdown(birthDate, now);

  const percentLived = Math.min(100, Math.max(0, (elapsedMs / totalSpanMs) * 100));
  const percentRemaining = Math.max(0, 100 - percentLived);

  // Future-optimising horizon counts
  const remainingQuarters90d = Math.floor(remainingCalendarDays / 90);
  const remainingMonthsTotal = remaining.years * 12 + remaining.months;
  const remainingWeekends = isGoalReached ? 0 : countRemainingWeekends(now, targetDate);
  const remainingBirthdays = isGoalReached ? 0 : countRemainingBirthdays(dobParts, safeTargetAge, now);

  // Total seconds/minutes/hours remaining
  const totalHoursLeft = Math.floor(rawRemainingMs / MS_PER_HOUR);
  const totalMinutesLeft = Math.floor(rawRemainingMs / MS_PER_MINUTE);
  const totalSecondsLeft = Math.floor(rawRemainingMs / MS_PER_SECOND);

  return {
    dobIso,
    dobParts,
    targetAge: safeTargetAge,
    targetIso: `${String(targetParts.year).padStart(4, '0')}-${String(targetParts.month).padStart(2, '0')}-${String(targetParts.day).padStart(2, '0')}`,
    birthDate,
    targetDate,
    isGoalReached,
    isNotBornYet,
    ageNow,
    remaining,
    totalSpanDays,
    elapsedCalendarDays,
    remainingCalendarDays,
    remainingExactDays,
    remainingFullWeeks,
    remainingWeekRemainderDays,
    remainingWeeksExact,
    remainingYearsExact,
    remainingMonthsTotal,
    remainingQuarters90d,
    remainingWeekends,
    remainingBirthdays,
    totalHoursLeft,
    totalMinutesLeft,
    totalSecondsLeft,
    percentLived,
    percentRemaining,
  };
}

/**
 * Build metadata for the 60-year x 52-week Life Matrix.
 * Row `age` (0 .. targetAge-1) represents one year from birthday(age) to birthday(age+1).
 * Week `w` (0..51) represents the 7-day slice from birthday(age) + w*7 days (week 51 includes the extra 1-2 days to next birthday).
 */
export function buildLifeGrid(dobIso, targetAge, now = new Date()) {
  const dobParts = parseIsoDate(dobIso);
  const safeTargetAge = Math.max(1, Math.min(120, Math.round(Number(targetAge) || DEFAULT_TARGET_AGE)));
  const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);

  const rows = [];
  let currentAge = null;
  let currentWeek = null;

  for (let age = 0; age < safeTargetAge; age += 1) {
    const yearStart = toLocalMidnight(addYearsClamped(dobParts, age));
    const yearEnd = toLocalMidnight(addYearsClamped(dobParts, age + 1));
    const daysIntoYear = diffCalendarDays(yearStart, todayMid);
    const totalYearDays = diffCalendarDays(yearStart, yearEnd);

    const isCurrentYear = daysIntoYear >= 0 && daysIntoYear < totalYearDays;
    let activeWeekInYear = -1;
    if (isCurrentYear) {
      activeWeekInYear = Math.min(51, Math.floor(daysIntoYear / 7));
      currentAge = age;
      currentWeek = activeWeekInYear;
    }

    const weeks = [];
    for (let w = 0; w < 52; w += 1) {
      const weekStart = new Date(yearStart.getFullYear(), yearStart.getMonth(), yearStart.getDate() + w * 7);
      let status = 'future';
      if (daysIntoYear >= totalYearDays) {
        status = 'lived';
      } else if (daysIntoYear >= 0) {
        if (w < activeWeekInYear) status = 'lived';
        else if (w === activeWeekInYear) status = 'current';
        else status = 'future';
      }

      weeks.push({
        age,
        weekIndex: w,
        status,
        weekStartIso: formatLocalIso(weekStart),
      });
    }

    rows.push({
      age,
      yearLabel: yearStart.getFullYear(),
      isCurrentYear,
      weeks,
    });
  }

  return {
    rows,
    totalCells: safeTargetAge * 52,
    currentAge,
    currentWeek,
  };
}

/**
 * Format a local Date object as YYYY-MM-DD.
 */
export function formatLocalIso(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
