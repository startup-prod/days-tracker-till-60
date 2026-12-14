import {
  buildLifeGrid,
  computeLifeMetrics,
  formatLocalIso,
  parseIsoDate,
} from './timeMath.js';
import { getDefaultState, loadState, resetState, saveState } from './storage.js';

const numFmt = new Intl.NumberFormat();

let state = loadState();

let lastGridKey = '';
let latestMetrics = null;

// DOM references
const el = {
  html: document.documentElement,
  headerSpanLabel: document.getElementById('header-span-label'),
  btnTheme: document.getElementById('btn-theme'),
  themeIcon: document.getElementById('theme-icon'),
  themeLabel: document.getElementById('theme-label'),
  btnSettings: document.getElementById('btn-settings'),
  settingsPanel: document.getElementById('settings-panel'),
  inputDob: document.getElementById('input-dob'),
  inputTargetAge: document.getElementById('input-target-age'),
  btnExport: document.getElementById('btn-export'),
  inputImport: document.getElementById('input-import'),
  btnReset: document.getElementById('btn-reset'),
  settingsError: document.getElementById('settings-error'),

  currentAgeLabel: document.getElementById('current-age-label'),
  heroHeadline: document.getElementById('hero-headline'),
  liveHms: document.getElementById('live-hms'),
  statYearsExact: document.getElementById('stat-years-exact'),
  statYmdBreakdown: document.getElementById('stat-ymd-breakdown'),
  statWeeksFull: document.getElementById('stat-weeks-full'),
  statWeeksSub: document.getElementById('stat-weeks-sub'),
  statDaysLeft: document.getElementById('stat-days-left'),
  statHoursSub: document.getElementById('stat-hours-sub'),
  progressLivedText: document.getElementById('progress-lived-text'),
  progressRemainingText: document.getElementById('progress-remaining-text'),
  lifeProgressBar: document.getElementById('life-progress-bar'),
  lifeProgressFill: document.getElementById('life-progress-fill'),
  miniSprints: document.getElementById('mini-sprints'),
  miniWeekends: document.getElementById('mini-weekends'),
  miniMonths: document.getElementById('mini-months'),
  miniBirthdays: document.getElementById('mini-birthdays'),

  sprintTotalBadge: document.getElementById('sprint-total-badge'),
  sprintDaysCount: document.getElementById('sprint-days-count'),
  btnLogDay: document.getElementById('btn-log-day'),
  btnResetSprint: document.getElementById('btn-reset-sprint'),
  inputSprintFocus: document.getElementById('input-sprint-focus'),

  milestoneList: document.getElementById('milestone-list'),
  milestoneForm: document.getElementById('milestone-form'),
  newMsAge: document.getElementById('new-ms-age'),
  newMsTitle: document.getElementById('new-ms-title'),

  matrixTotalWeeks: document.getElementById('matrix-total-weeks'),
  matrixInspector: document.getElementById('matrix-inspector'),
  lifeMatrix: document.getElementById('life-matrix'),
};

function pad2(n) {
  return String(n).padStart(2, '0');
}

function formatReadableDate(date) {
  return date.toLocaleDateString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function applyTheme(theme) {
  const safeTheme = theme === 'light' ? 'light' : 'dark';
  el.html.setAttribute('data-theme', safeTheme);
  el.themeIcon.innerHTML = safeTheme === 'dark' ? '&#9788;' : '&#9790;';
  el.themeLabel.textContent = safeTheme === 'dark' ? 'Light' : 'Dark';
}

function syncControlsFromState() {
  applyTheme(state.theme);
  el.inputDob.value = state.dob;
  el.inputTargetAge.value = state.targetAge;

  el.inputSprintFocus.value = state.sprintFocus || '';
  el.sprintDaysCount.textContent = String(state.sprintDaysDone || 0);
}

function renderMetrics() {
  const now = new Date();
  let metrics;
  try {
    metrics = computeLifeMetrics(state.dob, state.targetAge, now);
    el.settingsError.textContent = '';
  } catch (err) {
    el.settingsError.textContent = err.message;
    return;
  }

  latestMetrics = metrics;

  // Header & hero metadata
  el.headerSpanLabel.textContent = `Born ${formatReadableDate(metrics.birthDate)} \u2192 Target ${formatReadableDate(metrics.targetDate)}`;
  el.heroHeadline.textContent = metrics.isGoalReached
    ? `Target Age ${metrics.targetAge} Reached!`
    : `Time Left to Reach Age ${metrics.targetAge}`;

  el.currentAgeLabel.textContent = metrics.isNotBornYet
    ? 'Birth date is in the future'
    : `Current Age: ${metrics.ageNow.years}y ${metrics.ageNow.months}m ${metrics.ageNow.days}d`;

  document.querySelectorAll('.target-age-inline').forEach((node) => {
    node.textContent = String(metrics.targetAge);
  });

  // Live HH:MM:SS tick
  el.liveHms.textContent = `${pad2(metrics.remaining.hours)}:${pad2(metrics.remaining.minutes)}:${pad2(metrics.remaining.seconds)}`;

  // Primary countdown tiles
  el.statYearsExact.textContent = `${metrics.remainingYearsExact.toFixed(2)} yrs`;
  el.statYmdBreakdown.textContent = `${metrics.remaining.years}y ${metrics.remaining.months}m ${metrics.remaining.days}d exact`;

  const weekTail = metrics.remainingWeekRemainderDays > 0
    ? ` + ${metrics.remainingWeekRemainderDays}d`
    : '';
  el.statWeeksFull.textContent = `${numFmt.format(metrics.remainingFullWeeks)} wks${weekTail}`;
  el.statWeeksSub.textContent = `${metrics.remainingWeeksExact.toFixed(1)} total weeks`;

  el.statDaysLeft.textContent = `${numFmt.format(metrics.remainingCalendarDays)} days`;
  el.statHoursSub.textContent = `${numFmt.format(metrics.totalHoursLeft)} hours left`;

  // Progress bar
  const livedStr = metrics.percentLived.toFixed(2);
  const remStr = metrics.percentRemaining.toFixed(2);
  el.progressLivedText.textContent = `${livedStr}% lived (${numFmt.format(metrics.elapsedCalendarDays)} days)`;
  el.progressRemainingText.textContent = `${remStr}% remaining (${numFmt.format(metrics.remainingCalendarDays)} days)`;
  el.lifeProgressBar.setAttribute('aria-valuenow', livedStr);
  el.lifeProgressFill.style.width = `${metrics.percentLived}%`;

  // Horizon strip
  el.miniSprints.textContent = numFmt.format(metrics.remainingQuarters90d);
  el.miniWeekends.textContent = numFmt.format(metrics.remainingWeekends);
  el.miniMonths.textContent = numFmt.format(metrics.remainingMonthsTotal);
  el.miniBirthdays.textContent = numFmt.format(metrics.remainingBirthdays);
  el.sprintTotalBadge.textContent = numFmt.format(metrics.remainingQuarters90d);

  renderMilestones(metrics);
  renderLifeMatrixIfNeeded(metrics, now);
}

function renderMilestones(metrics) {
  const sorted = [...state.milestones].sort((a, b) => a.age - b.age);
  el.milestoneList.innerHTML = '';

  const currentAgeDecimal = metrics.ageNow.years + metrics.ageNow.months / 12;

  for (const ms of sorted) {
    const li = document.createElement('li');
    li.className = `milestone-item${ms.done ? ' is-done' : ''}`;

    const left = document.createElement('div');
    left.className = 'ms-left';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = Boolean(ms.done);
    checkbox.setAttribute('aria-label', `Mark milestone ${ms.title} complete`);
    checkbox.addEventListener('change', () => {
      ms.done = checkbox.checked;
      saveState(state);
      renderMilestones(latestMetrics);
    });

    const ageTag = document.createElement('span');
    ageTag.className = 'ms-age';
    ageTag.textContent = `Age ${ms.age}`;

    const title = document.createElement('span');
    title.className = 'ms-title';
    title.textContent = ms.title;
    title.title = ms.note ? `${ms.title} — ${ms.note}` : ms.title;

    left.append(checkbox, ageTag, title);

    const right = document.createElement('div');
    right.className = 'ms-right';

    const countdown = document.createElement('span');
    countdown.className = 'ms-countdown';
    if (ms.done) {
      countdown.textContent = 'Done';
    } else if (ms.age <= metrics.ageNow.years) {
      countdown.textContent = 'Reached';
    } else {
      const yrsLeft = Math.max(0, ms.age - currentAgeDecimal);
      const wksLeft = Math.round(yrsLeft * 52.1775);
      countdown.textContent = `${numFmt.format(wksLeft)} wks`;
    }

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'ms-delete';
    delBtn.textContent = '\u00d7';
    delBtn.setAttribute('aria-label', `Delete milestone ${ms.title}`);
    delBtn.addEventListener('click', () => {
      state.milestones = state.milestones.filter((item) => item.id !== ms.id);
      saveState(state);
      lastGridKey = ''; // refresh milestone row highlights
      renderMetrics();
    });

    right.append(countdown, delBtn);
    li.append(left, right);
    el.milestoneList.appendChild(li);
  }
}

function renderLifeMatrixIfNeeded(metrics, now) {
  const milestoneAges = new Set(state.milestones.map((m) => Number(m.age)));
  const gridKey = `${metrics.dobIso}|${metrics.targetAge}|${formatLocalIso(now)}|${[...milestoneAges].sort().join(',')}`;
  if (gridKey === lastGridKey) return;
  lastGridKey = gridKey;

  const grid = buildLifeGrid(metrics.dobIso, metrics.targetAge, now);
  el.matrixTotalWeeks.textContent = numFmt.format(grid.totalCells);

  const frag = document.createDocumentFragment();
  for (const row of grid.rows) {
    const rowEl = document.createElement('div');
    rowEl.className = 'matrix-row';
    if (row.age > 0 && row.age % 10 === 0) {
      rowEl.classList.add('is-decade-start');
    }
    if (milestoneAges.has(row.age)) {
      rowEl.classList.add('is-milestone-age');
    }

    const ageLabel = document.createElement('span');
    ageLabel.className = 'matrix-age-label';
    ageLabel.textContent = row.age % 5 === 0 || milestoneAges.has(row.age) || row.isCurrentYear
      ? `${row.age}`
      : '';
    rowEl.appendChild(ageLabel);

    for (const w of row.weeks) {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = `week-cell ${w.status}`;
      cell.dataset.age = String(w.age);
      cell.dataset.week = String(w.weekIndex + 1);
      cell.dataset.date = w.weekStartIso;
      cell.dataset.status = w.status;
      cell.setAttribute('aria-label', `Age ${w.age}, Week ${w.weekIndex + 1}, starting ${w.weekStartIso}`);
      rowEl.appendChild(cell);
    }

    frag.appendChild(rowEl);
  }

  el.lifeMatrix.innerHTML = '';
  el.lifeMatrix.appendChild(frag);
}

// Delegated hover/focus inspection for the 3,120 week cells
function inspectCell(target) {
  if (!target || !target.classList.contains('week-cell')) return;
  const { age, week, date, status } = target.dataset;
  const statusLabel =
    status === 'current' ? 'Current Week' : status === 'lived' ? 'Lived' : 'Future Horizon';
  const msAtAge = state.milestones.filter((m) => Number(m.age) === Number(age));
  const msNote = msAtAge.length > 0 ? ` \u2022 Milestone: ${msAtAge.map((m) => m.title).join(', ')}` : '';
  el.matrixInspector.textContent = `Age ${age}, Week ${week}/52 \u2022 Week of ${date} \u2022 ${statusLabel}${msNote}`;
}

el.lifeMatrix.addEventListener('mouseover', (e) => inspectCell(e.target));
el.lifeMatrix.addEventListener('focusin', (e) => inspectCell(e.target));

// Event bindings
el.btnTheme.addEventListener('click', () => {
  state.theme = state.theme === 'dark' ? 'light' : 'dark';
  applyTheme(state.theme);
  saveState(state);
});

el.btnSettings.addEventListener('click', () => {
  const isHidden = el.settingsPanel.classList.toggle('hidden');
  el.btnSettings.setAttribute('aria-expanded', String(!isHidden));
});

el.inputDob.addEventListener('change', () => {
  try {
    parseIsoDate(el.inputDob.value);
    state.dob = el.inputDob.value;
    saveState(state);
    lastGridKey = '';
    renderMetrics();
  } catch (err) {
    el.settingsError.textContent = err.message;
  }
});

el.inputTargetAge.addEventListener('change', () => {
  const parsed = Math.max(1, Math.min(120, Math.round(Number(el.inputTargetAge.value) || 60)));
  state.targetAge = parsed;
  el.inputTargetAge.value = parsed;
  saveState(state);
  lastGridKey = '';
  renderMetrics();
});

el.btnReset.addEventListener('click', () => {
  state = resetState();
  lastGridKey = '';
  syncControlsFromState();
  renderMetrics();
});

el.btnExport.addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `horizon-${state.targetAge}-backup.json`;
  a.click();
  URL.revokeObjectURL(url);
});

el.inputImport.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const imported = JSON.parse(text);
    parseIsoDate(imported.dob);
    const defaults = getDefaultState();
    state = {
      ...defaults,
      ...imported,
      milestones: Array.isArray(imported.milestones) ? imported.milestones : defaults.milestones,
    };
    saveState(state);
    lastGridKey = '';
    syncControlsFromState();
    renderMetrics();
    el.settingsError.textContent = '';
  } catch (err) {
    el.settingsError.textContent = `Import failed: ${err.message}`;
  } finally {
    el.inputImport.value = '';
  }
});

// Sprint controls
el.inputSprintFocus.addEventListener('input', () => {
  state.sprintFocus = el.inputSprintFocus.value;
  saveState(state);
});

el.btnLogDay.addEventListener('click', () => {
  state.sprintDaysDone = Math.min(90, (state.sprintDaysDone || 0) + 1);
  el.sprintDaysCount.textContent = String(state.sprintDaysDone);
  saveState(state);
});

el.btnResetSprint.addEventListener('click', () => {
  state.sprintDaysDone = 0;
  el.sprintDaysCount.textContent = '0';
  saveState(state);
});

// Add milestone
el.milestoneForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const age = Math.max(1, Math.min(120, Math.round(Number(el.newMsAge.value))));
  const title = el.newMsTitle.value.trim();
  if (!title || Number.isNaN(age)) return;

  state.milestones.push({
    id: `m-${Date.now()}`,
    age,
    title,
    note: '',
    done: false,
  });
  saveState(state);
  el.newMsAge.value = '';
  el.newMsTitle.value = '';
  lastGridKey = '';
  renderMetrics();
});

// Boot
syncControlsFromState();
renderMetrics();
setInterval(renderMetrics, 1000);
