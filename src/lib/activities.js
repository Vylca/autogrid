// Language activities assessed by a grid (CO, CE, EO, EOI, EE, médiation),
// each with its own colour. The colours stay away from the red to green
// scale of the acquisition levels.
export const ACTIVITIES = [
  { key: 'CO', color: '#1d5fd6', icon: 'ear' },
  { key: 'CE', color: '#0b8193', icon: 'book' },
  { key: 'EO', color: '#7a3be0', icon: 'mic' },
  { key: 'EOI', color: '#b8269f', icon: 'chat' },
  { key: 'EE', color: '#9a5a12', icon: 'pen' },
  { key: 'MED', color: '#4b5563', icon: 'swap' },
];

const KEYS = ACTIVITIES.map((a) => a.key);

export function activityOf(key) {
  return ACTIVITIES.find((a) => a.key === key) || null;
}

// Activities of a grid, in the order of the list.
export function gridActivities(grid) {
  const set = new Set(Array.isArray(grid?.activities) ? grid.activities : []);
  return ACTIVITIES.filter((a) => set.has(a.key));
}

// An assessment shows the activities of its own grid, or those of the grid it
// was made from when its own copy has none (assessments made before 0.14).
export function examActivities(exam, grids = []) {
  const own = gridActivities(exam?.grid);
  if (own.length) return own;
  return gridActivities(grids.find((g) => g.id === exam?.sourceGridId));
}

export function toggleActivity(grid, key) {
  if (!KEYS.includes(key)) return;
  const list = Array.isArray(grid.activities) ? grid.activities : [];
  grid.activities = list.includes(key) ? list.filter((k) => k !== key) : KEYS.filter((k) => k === key || list.includes(k));
}
