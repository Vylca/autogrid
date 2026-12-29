// Highlighters used on the paper copy: the colour and what it shows.
// grid.markers = [{ id, color: 'yellow' | ..., label }], printed on the grid.
import { uid } from './model.js';

export const MARKER_COLORS = [
  { key: 'yellow', color: '#fde047' },
  { key: 'green', color: '#86efac' },
  { key: 'pink', color: '#f9a8d4' },
  { key: 'blue', color: '#7dd3fc' },
  { key: 'orange', color: '#fdba74' },
  { key: 'purple', color: '#c4b5fd' },
];

export function markerColor(key) {
  return (MARKER_COLORS.find((c) => c.key === key) || MARKER_COLORS[0]).color;
}

export function markersOf(grid) {
  return Array.isArray(grid?.markers) ? grid.markers : [];
}

// The ones to print: a label is needed.
export function shownMarkers(grid) {
  return markersOf(grid).filter((m) => String(m.label || '').trim());
}

// Adds a line with the first colour not used yet.
export function addMarker(grid) {
  if (!Array.isArray(grid.markers)) grid.markers = [];
  const used = new Set(grid.markers.map((m) => m.color));
  const free = MARKER_COLORS.find((c) => !used.has(c.key)) || MARKER_COLORS[0];
  const m = { id: uid(), color: free.key, label: '' };
  grid.markers.push(m);
  return m;
}
