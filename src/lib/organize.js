// Organizing assessments by class, level (6e to 3e), grid, theme or term,
// with filters, class colours and the progress of the grading.
// Themes are tags of a grid. An assessment takes the themes of the grid it was
// made from, or of its own copy when that grid was deleted.
import { unnamedOf } from './unnamed.js';
import { examScore, examAverage, roleMap } from './groups.js';
import { examActivities } from './activities.js';

export const LEVELS = ['6e', '5e', '4e', '3e'];
export const GROUP_BY = ['date', 'class', 'level', 'grid', 'theme', 'term'];
export const STATUSES = ['todo', 'progress', 'done'];

// ---- Class colours ----------------------------------------------------------------

// Orange comes last: it is also the colour of "in progress".
export const CLASS_COLORS = ['#2f6bd8', '#8b5cf6', '#0e9aa7', '#d6457f', '#279467', '#4a57c4', '#8d5a3b', '#9b2fae', '#5f8f2a', '#c0392b', '#b8860b', '#e0782a'];

// Gives a colour to each class without one, the first colours not in use, by name.
export function ensureClassColors(classes) {
  const used = new Set(classes.map((c) => c.color).filter(Boolean));
  const sorted = [...classes].sort((a, b) => collatorCompare(a.name, b.name));
  for (const c of sorted) {
    if (c.color) continue;
    const free = CLASS_COLORS.find((x) => !used.has(x)) || CLASS_COLORS[used.size % CLASS_COLORS.length];
    c.color = free;
    used.add(free);
  }
}

export function classColor(cls) {
  return cls?.color || '#8a93a6';
}

// ---- Progress of the grading ------------------------------------------------------

// { total, done, left, avg, target, status } status: 'todo', 'progress', 'done', or '' without students.
export function examProgress(exam, cls, target) {
  const map = exam.grid.groupWork ? roleMap(exam) : null;
  // Group work: only students placed in a group are graded.
  // Copies without a name count as students until given to one.
  const ids = cls ? [...cls.students.map((s) => s.id).filter((id) => !map || map[id]), ...(map ? [] : unnamedOf(exam).map((u) => u.id))] : [];
  let done = 0;
  let started = 0;
  for (const id of ids) {
    const s = examScore(exam, id, map);
    if (s.status === 'complete' || s.status === 'offtopic' || s.status === 'absent' || s.status === 'exempt') done++;
    else if (s.status === 'partial') started++;
  }
  const avg = examAverage(exam, ids);
  let status = '';
  if (ids.length) status = done === ids.length ? 'done' : done || started ? 'progress' : 'todo';
  return { total: ids.length, done, left: ids.length - done, avg, target, status };
}

// ---- Terms ------------------------------------------------------------------------

// French school year: T1 September to November, T2 December to February, T3 March to August.
export function termOf(date) {
  const m = /^(\d{4})-(\d{2})/.exec(date || '');
  if (!m) return null;
  const y = Number(m[1]);
  const month = Number(m[2]);
  const term = month >= 9 && month <= 11 ? 1 : month === 12 || month <= 2 ? 2 : 3;
  const start = month >= 9 ? y : y - 1;
  return { term, start, key: `${start}-${term}`, rank: start * 4 + term };
}

// ---- Filters ----------------------------------------------------------------------

export function emptyFilters() {
  return { search: '', classes: [], levels: [], activities: [], themes: [], statuses: [], archived: false };
}

function norm(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

// progress: (exam) => examProgress result.
export function filterExams(exams, filters, { classes, grids, progress }) {
  const f = { ...emptyFilters(), ...(filters || {}) };
  const words = norm(f.search).split(/\s+/).filter(Boolean);
  return exams.filter((exam) => {
    if (!f.archived && exam.archived) return false;
    const cls = classes.find((c) => c.id === exam.classId);
    if (f.classes.length && !f.classes.includes(exam.classId)) return false;
    if (f.levels.length && !f.levels.includes(classLevel(cls))) return false;
    if (f.activities.length && !examActivities(exam, grids).some((a) => f.activities.includes(a.key))) return false;
    const themes = examThemes(exam, grids);
    if (f.themes.length && !themes.some((th) => f.themes.includes(th))) return false;
    if (f.statuses.length && !f.statuses.includes(progress(exam).status)) return false;
    if (words.length) {
      const hay = norm([exam.name, exam.grid.name, cls?.name, ...themes].join(' '));
      if (!words.every((w) => hay.includes(w))) return false;
    }
    return true;
  });
}

export function activeFilterCount(filters) {
  const f = { ...emptyFilters(), ...(filters || {}) };
  return f.classes.length + f.levels.length + f.activities.length + f.themes.length + f.statuses.length + (f.archived ? 1 : 0) + (f.search.trim() ? 1 : 0);
}

const collator = new Intl.Collator('fr', { numeric: true, sensitivity: 'base' });
function collatorCompare(a, b) {
  return collator.compare(String(a || ''), String(b || ''));
}

// "3E", "3e B", "301", "3ème A" -> "3e". A level set on the class wins.
export function classLevel(cls) {
  if (!cls) return '';
  if (cls.level) return cls.level;
  const m = String(cls.name || '').trim().match(/^([3-6])/);
  return m ? `${m[1]}e` : '';
}

export function cleanTheme(name) {
  return String(name || '').replace(/\s+/g, ' ').trim();
}

export function themesOf(grid) {
  return Array.isArray(grid?.themes) ? grid.themes : [];
}

export function examThemes(exam, grids) {
  const source = grids.find((g) => g.id === exam.sourceGridId);
  return themesOf(source || exam.grid);
}

// Every theme in use, sorted.
export function allThemes(grids) {
  const seen = new Map();
  for (const g of grids) for (const th of themesOf(g)) if (!seen.has(th.toLowerCase())) seen.set(th.toLowerCase(), th);
  return [...seen.values()].sort(collator.compare);
}

// exams: already sorted (most recent first), kept in that order in each group.
// Returns [{ key, label, exams, none }]. none: the group of exams without a class,
// level or theme, always last. With 'date', one group without a label.
export function groupExams(exams, by, { classes, grids, labels = {} }) {
  if (!GROUP_BY.includes(by) || by === 'date') return [{ key: 'all', label: '', exams: [...exams] }];
  const groups = new Map();
  const add = (key, label, exam, order = label, none = false) => {
    if (!groups.has(key)) groups.set(key, { key, label, order, none, exams: [] });
    groups.get(key).exams.push(exam);
  };
  for (const exam of exams) {
    const cls = classes.find((c) => c.id === exam.classId);
    if (by === 'class') {
      if (cls) add(cls.id, cls.name, exam);
      else add('none', labels.noClass || '', exam, '', true);
    } else if (by === 'level') {
      const lvl = classLevel(cls);
      const i = LEVELS.indexOf(lvl);
      if (lvl) add(`l:${lvl}`, lvl, exam, i === -1 ? `9${lvl}` : String(i));
      else add('none', labels.noLevel || '', exam, '', true);
    } else if (by === 'grid') {
      const source = grids.find((g) => g.id === exam.sourceGridId);
      const name = source ? source.name : exam.grid.name;
      add(source ? source.id : `copy:${name}`, name || labels.untitled || '', exam);
    } else if (by === 'theme') {
      const list = examThemes(exam, grids);
      if (!list.length) add('none', labels.noTheme || '', exam, '', true);
      for (const th of list) add(`t:${th.toLowerCase()}`, th, exam);
    } else if (by === 'term') {
      // Most recent term first.
      const term = termOf(exam.date);
      if (term) add(`term:${term.key}`, labels.term ? labels.term(term) : term.key, exam, String(100000 - term.rank).padStart(6, '0'));
      else add('none', labels.noDate || '', exam, '', true);
    }
  }
  return [...groups.values()].sort((a, b) => (a.none !== b.none ? (a.none ? 1 : -1) : collator.compare(a.order, b.order)));
}
