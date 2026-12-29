// Core constants and factories for grids, classes and exams.

export const CECRL_LEVELS = ['A1', 'A1+', 'A2', 'A2+', 'B1', 'B1+', 'B2', 'B2+', 'C1', 'C2'];

export const PLACEMENT_PRESETS = [
  { id: '5e', levels: ['A1', 'A1+', 'A2', 'A2+'] },
  { id: '3e', levels: ['A1+', 'A2', 'A2+', 'B1'] },
  { id: 'all', levels: CECRL_LEVELS },
  { id: 'empty', levels: [] },
];

// Acquisition levels, LSU / Pronote style. Codes 1 to 6, 6 being the best.
export const ACQ_LEVELS = [
  { code: '6', key: 'tbm', color: '#0E7A3A', text: '#FFFFFF' },
  { code: '5', key: 'ms', color: '#3DA84A', text: '#FFFFFF' },
  { code: '4', key: 'pm', color: '#A4CF3A', text: '#1C2333' },
  { code: '3', key: 'mf', color: '#F5D020', text: '#1C2333' },
  { code: '2', key: 'dm', color: '#F2901E', text: '#1C2333' },
  { code: '1', key: 'mi', color: '#E2231A', text: '#FFFFFF' },
];

// Special marks. A and D remove the item from the total, R counts as 0.
export const SPECIAL_MARKS = [
  { code: 'A', key: 'absent' },
  { code: 'D', key: 'exempt' },
  { code: 'R', key: 'notHandedIn' },
];

export const DATA_VERSION = 4;

// Grid format. 3: categories with their own rows, importance in parts.
export const GRID_MODEL = 3;

export function uid() {
  return crypto.randomUUID().replace(/-/g, '').slice(0, 16);
}

export function emptyData() {
  return {
    version: DATA_VERSION,
    settings: { lang: 'fr' },
    grids: [],
    classes: [],
    exams: [],
  };
}

export function acqLevel(code) {
  return ACQ_LEVELS.find((l) => l.code === code) || null;
}

export function isSpecial(code) {
  return code === 'A' || code === 'D' || code === 'R';
}

export function newCategory(name = '') {
  return { id: uid(), name, importance: 0, rows: [] };
}

export function newRole(name = '', count = 1) {
  return { id: uid(), name, count };
}

export function newRow(level, descriptor = '') {
  return { id: uid(), level, descriptor, importance: 0 };
}

export function newCriterion(name = '', importance = 0) {
  return { id: uid(), name, importance };
}

export function newLevel(level) {
  return { id: uid(), level };
}

export function presetLevels(presetId) {
  return (PLACEMENT_PRESETS.find((p) => p.id === presetId) || PLACEMENT_PRESETS[3]).levels;
}

// categoryNames: null or [] for a grid without categories.
// roleNames: group work with roles. Same sheet for every role, or with
// roleGrids, each role is graded as its own grid.
// groupWork without roleNames: same sheet for every member, groups of groupSize.
// synthetic: skills grid where each category gets one acquisition level directly.
export function newGrid({ name, type, presetId, categoryNames = null, roleNames = null, roleGrids = false, groupWork = false, groupSize = 2, synthetic = false }) {
  const now = new Date().toISOString();
  const levels = presetLevels(presetId);
  const grid = {
    id: uid(),
    model: GRID_MODEL,
    name: name || '',
    type: type === 'paliers' ? 'paliers' : 'competences',
    target: 20,
    presetId: presetId || 'empty',
    useCategories: false,
    groupWork: false,
    useRoles: false,
    roleGrids: false,
    roles: [],
    themes: [],
    critCategories: [],
    synthetic: false,
    activities: [],
    markers: [],
    studentContent: false,
    contentMode: 'written',
    groupSize: 2,
    rowImportance: false,
    cellOverride: false,
    categoryComments: false,
    categories: [],
    levels: [],
    criteria: [],
    cells: {},
    createdAt: now,
    updatedAt: now,
  };
  if (grid.type === 'competences') {
    const roles = (roleNames || []).map((n) => String(n).trim()).filter(Boolean);
    const perRole = roles.length > 0 && !!roleGrids;
    const names = perRole ? roles : (categoryNames || []).map((n) => String(n).trim()).filter(Boolean);
    grid.groupWork = !!groupWork || roles.length > 0;
    grid.useRoles = roles.length > 0;
    grid.roleGrids = perRole;
    grid.roles = perRole ? [] : roles.map((n) => newRole(n));
    grid.groupSize = Math.min(8, Math.max(2, Math.round(groupSize) || 2));
    grid.useCategories = names.length > 0;
    // Synthetic: one row per category, at the highest level of the preset.
    const synth = !!synthetic && !perRole;
    const catNames = names.length ? names : synth ? ['Catégorie 1'] : [''];
    if (synth) grid.useCategories = true;
    grid.synthetic = synth;
    grid.categories = catNames.map((n) => {
      const cat = newCategory(n);
      if (perRole) cat.count = 1;
      cat.rows = synth ? [newRow(levels[levels.length - 1] || '')] : levels.map((lvl) => newRow(lvl));
      return cat;
    });
  } else {
    // Level grids read from the highest level down, like printed CECRL grids.
    grid.levels = [...levels].reverse().map((lvl) => newLevel(lvl));
    // Level grid with categories: one empty criterion in each.
    const names = (categoryNames || []).map((n) => String(n).trim()).filter(Boolean);
    if (names.length) {
      grid.useCategories = true;
      grid.critCategories = names.map((n) => ({ id: uid(), name: n, importance: 0 }));
      grid.criteria = grid.critCategories.map((cat) => ({ ...newCriterion(''), categoryId: cat.id }));
    } else {
      grid.criteria = [newCriterion('')];
    }
  }
  return grid;
}

export function cloneDeep(obj) {
  return JSON.parse(JSON.stringify(obj));
}

// Copy a grid with fresh ids, used for "duplicate".
export function duplicateGrid(grid, suffix) {
  const g = cloneDeep(grid);
  g.id = uid();
  g.name = `${grid.name}${suffix}`;
  const now = new Date().toISOString();
  g.createdAt = now;
  g.updatedAt = now;
  if (g.type === 'competences') {
    for (const cat of g.categories) {
      cat.id = uid();
      for (const r of cat.rows) r.id = uid();
    }
    for (const role of g.roles || []) role.id = uid();
  } else {
    const levelMap = {};
    const critMap = {};
    for (const l of g.levels) {
      const id = uid();
      levelMap[l.id] = id;
      l.id = id;
    }
    for (const c of g.criteria) {
      const id = uid();
      critMap[c.id] = id;
      c.id = id;
    }
    const catMap = {};
    for (const cat of g.critCategories || []) {
      const id = uid();
      catMap[cat.id] = id;
      cat.id = id;
    }
    for (const c of g.criteria) if (c.categoryId) c.categoryId = catMap[c.categoryId] || c.categoryId;
    const cells = {};
    for (const [lid, row] of Object.entries(g.cells || {})) {
      if (!levelMap[lid]) continue;
      cells[levelMap[lid]] = {};
      for (const [cid, cell] of Object.entries(row)) {
        if (critMap[cid]) cells[levelMap[lid]][critMap[cid]] = cell;
      }
    }
    g.cells = cells;
  }
  return g;
}

export function newClass(name, students = []) {
  return { id: uid(), name, students };
}

export function newStudent(lastName, firstName) {
  return { id: uid(), lastName: lastName || '', firstName: firstName || '' };
}

export function sortStudents(students) {
  return [...students].sort(
    (a, b) =>
      a.lastName.localeCompare(b.lastName, 'fr', { sensitivity: 'base' }) ||
      a.firstName.localeCompare(b.firstName, 'fr', { sensitivity: 'base' }),
  );
}

export function newExam({ name, date, classId, grid }) {
  const copy = cloneDeep(grid);
  return {
    id: uid(),
    name: name || '',
    date: date || new Date().toISOString().slice(0, 10),
    classId,
    sourceGridId: grid.id,
    grid: copy,
    results: {},
    groups: [],
    createdAt: new Date().toISOString(),
  };
}

export function emptyResult() {
  return { marks: {}, comments: {}, comment: '', partial: {}, adjustments: [] };
}
