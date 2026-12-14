import { DEFAULT_DOB, DEFAULT_TARGET_AGE } from './timeMath.js';

const STORAGE_KEY = 'horizon60.state.v1';

export function getDefaultState() {
  return {
    dob: DEFAULT_DOB,
    targetAge: DEFAULT_TARGET_AGE,
    theme: 'dark',
    sprintFocus: 'Build consistent weekly deep-work and health habits.',
    sprintDaysDone: 0,
    milestones: [
      { id: 'm-30', age: 30, title: 'Prime Decade Foundation', note: 'Career leverage, health baseline & financial runway', done: false },
      { id: 'm-40', age: 40, title: 'Peak Compounding Era', note: 'Deep mastery & autonomous wealth trajectory', done: false },
      { id: 'm-50', age: 50, title: 'Optionality & Mentorship', note: 'High freedom, resilient health, strategic impact', done: false },
      { id: 'm-60', age: 60, title: '60th Birthday Horizon', note: 'June 16, 2061 — Look back proud of every week', done: false },
    ],
  };
}

export function loadState() {
  const defaults = getDefaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      ...defaults,
      ...parsed,
      milestones: Array.isArray(parsed.milestones) ? parsed.milestones : defaults.milestones,
    };
  } catch {
    return defaults;
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export function resetState() {
  const defaults = getDefaultState();
  saveState(defaults);
  return defaults;
}
