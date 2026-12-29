import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newGrid, newCategory, newRow, newCriterion, newExam, emptyResult, duplicateGrid } from '../src/lib/model.js';
import { splitHalf, colorPoints, levelPoints, scaleInfo, cellPoints, setCellPoints, resetCellPoints, snapHalf } from '../src/lib/bareme.js';
import { scoreStudent, roundTo, gridItems } from '../src/lib/scoring.js';
import { integerWeights, migrateGrid, migrateExam } from '../src/lib/migrate.js';
import { decodeBytes, extractStudents, splitFullName } from '../src/lib/csv.js';

const isHalf = (v) => Math.abs(v * 2 - Math.round(v * 2)) < 1e-9;
const sum = (a) => a.reduce((x, y) => x + y, 0);

function skills(categories, { target = 20, rowImportance = false } = {}) {
  const g = newGrid({ name: 't', type: 'competences', presetId: 'empty', categoryNames: categories.map((c) => c.name || 'x') });
  g.target = target;
  g.rowImportance = rowImportance;
  g.categories = categories.map((c, i) => ({
    ...newCategory(c.name || ''),
    id: `c${i}`,
    importance: c.imp || 0,
    rows: (c.rows || [0]).map((imp, j) => ({ ...newRow('A2'), id: `c${i}r${j}`, importance: imp })),
  }));
  return g;
}

test('parts: normal is 4, each +1 adds a quarter', () => {
  assert.deepEqual(splitHalf(20, [4, 4, 4, 4]), [5, 5, 5, 5]);
  assert.deepEqual(splitHalf(20, [5, 4, 4, 4]), [6, 5, 4.5, 4.5]);
  assert.deepEqual(splitHalf(20, [6, 4, 4, 4]), [6.5, 4.5, 4.5, 4.5]);
  assert.deepEqual(splitHalf(20, [8, 4, 4, 4]), [8, 4, 4, 4]);
  assert.deepEqual(splitHalf(20, [4, 4, 4]), [7, 6.5, 6.5]);
  assert.deepEqual(splitHalf(20, [6, 4, 4, 3, 3]), [6, 4, 4, 3, 3]);
});

test('split always lands exactly on the target, in half points', () => {
  for (const target of [10, 15, 17.5, 20, 23, 40]) {
    for (const parts of [[4], [4, 4, 4], [5, 4, 4, 4, 3, 7], [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], [12, 1]]) {
      const r = splitHalf(target, parts);
      assert.equal(sum(r), target);
      r.forEach((v) => assert.ok(isHalf(v)));
    }
  }
});

test('color points are fifths of the row, rounded to the half point', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((c) => colorPoints(5, String(c))), [0, 1, 2, 3, 4, 5]);
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((c) => colorPoints(6, String(c))), [0, 1, 2.5, 3.5, 5, 6]);
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((c) => colorPoints(2, String(c))), [0, 0.5, 1, 1, 1.5, 2]);
  assert.equal(colorPoints(5, 'A'), null);
});

test('level points: lowest is 1 step, highest is the whole criterion', () => {
  assert.deepEqual([1, 2, 3, 4].map((k) => levelPoints(4, k, 4)), [1, 2, 3, 4]);
  assert.deepEqual([1, 2, 3, 4].map((k) => levelPoints(6, k, 4)), [1.5, 3, 4.5, 6]);
  assert.deepEqual([1, 2, 3, 4].map((k) => levelPoints(3, k, 4)), [1, 1.5, 2.5, 3]);
});

test('categories: Grammaire +1 with 3 rows, Lexique and Prononciation with 2', () => {
  const g = skills([{ name: 'Grammaire', imp: 1, rows: [0, 0, 0] }, { name: 'Lexique', rows: [0, 0] }, { name: 'Prononciation', rows: [0, 0] }]);
  const info = scaleInfo(g);
  assert.deepEqual(g.categories.map((c) => info.catMax[c.id]), [8, 6, 6]);
  assert.deepEqual(g.categories.flatMap((c) => c.rows.map((r) => info.rowMax[r.id])), [3, 2.5, 2.5, 3, 3, 3, 3]);
  assert.equal(info.total, 20);
  const top = Object.fromEntries(gridItems(g).map((it) => [it.id, '6']));
  assert.equal(scoreStudent(g, { marks: top }).score, 20);
});

test('grid without categories: rows share the mark equally', () => {
  const g = newGrid({ name: 't', type: 'competences', presetId: '3e' });
  assert.equal(g.useCategories, false);
  assert.equal(g.categories.length, 1);
  const info = scaleInfo(g);
  assert.deepEqual(g.categories[0].rows.map((r) => info.rowMax[r.id]), [5, 5, 5, 5]);
  const ids = gridItems(g).map((it) => it.id);
  const r = scoreStudent(g, { marks: { [ids[0]]: '6', [ids[1]]: '5', [ids[2]]: '3', [ids[3]]: '1' } });
  assert.equal(r.score, 11);
  assert.equal(r.status, 'complete');
});

test('row importance is only used when the advanced option is on', () => {
  const off = skills([{ name: 'A', rows: [2, 0, 0, 0] }]);
  const on = skills([{ name: 'A', rows: [2, 0, 0, 0] }], { rowImportance: true });
  assert.deepEqual(off.categories[0].rows.map((r) => scaleInfo(off).rowMax[r.id]), [5, 5, 5, 5]);
  assert.deepEqual(on.categories[0].rows.map((r) => scaleInfo(on).rowMax[r.id]), [6.5, 4.5, 4.5, 4.5]);
});

test('empty categories get nothing and are flagged, the total stays on target', () => {
  const g = skills([{ name: 'A', rows: [0, 0] }, { name: 'B', rows: [] }]);
  const info = scaleInfo(g);
  assert.equal(info.total, 20);
  assert.deepEqual(info.warnings.map((w) => w.type), ['emptyCategory']);
});

test('rows under 2.5 points are flagged', () => {
  const g = skills([{ name: 'A', rows: Array(10).fill(0) }]);
  const info = scaleInfo(g);
  assert.equal(info.warnings[0].type, 'merged');
  assert.equal(info.warnings[0].ids.length, 10);
  assert.equal(scaleInfo(skills([{ name: 'A', rows: Array(8).fill(0) }])).warnings.length, 0);
});

test('every mark of every grid is a whole or half point', () => {
  for (const target of [10, 15, 20, 25]) {
    const g = skills([{ name: 'A', imp: 2, rows: [0, 1, 0] }, { name: 'B', imp: -1, rows: [0, 0] }, { name: 'C', rows: [3] }], { target, rowImportance: true });
    const items = gridItems(g);
    for (let code = 1; code <= 6; code++) {
      const marks = Object.fromEntries(items.map((it) => [it.id, String(code)]));
      const r = scoreStudent(g, { marks });
      assert.ok(isHalf(r.score));
      if (code === 6) assert.equal(r.score, target);
    }
  }
});

test('special marks', () => {
  const g = newGrid({ name: 't', type: 'competences', presetId: '3e' });
  const ids = gridItems(g).map((it) => it.id);
  // Dispensé: 5 + 4 + 2 out of 15 -> 14.67 -> 14.5
  let r = scoreStudent(g, { marks: { [ids[0]]: '6', [ids[1]]: '5', [ids[2]]: '3', [ids[3]]: 'D' } });
  assert.equal(r.score, 14.5);
  r = scoreStudent(g, { marks: Object.fromEntries(ids.map((i) => [i, 'R'])) });
  assert.equal(r.score, 0);
  r = scoreStudent(g, { marks: Object.fromEntries(ids.map((i) => [i, 'A'])) });
  assert.equal(r.status, 'absent');
  assert.equal(r.score, null);
  assert.equal(scoreStudent(g, { marks: { [ids[0]]: '6' } }).status, 'partial');
  assert.equal(scoreStudent(g, { marks: {} }).status, 'empty');
});

test('level grid: Banksy with importance, manual cells only in advanced mode', () => {
  const g = newGrid({ name: 'Banksy', type: 'paliers', presetId: '3e' });
  g.criteria = [newCriterion('Réalisation', 2), newCriterion('Cohérence'), newCriterion('Grammaire'), newCriterion('Lexique', -1), newCriterion('Prononciation', -1)];
  const info = scaleInfo(g);
  assert.deepEqual(g.criteria.map((c) => info.critMax[c.id]), [6, 4, 4, 3, 3]);
  const [b1, a2p, a2, a1p] = g.levels.map((l) => l.id);
  const [real, coh] = g.criteria.map((c) => c.id);
  assert.deepEqual([b1, a2p, a2, a1p].map((l) => cellPoints(g, l, coh)), [4, 3, 2, 1]);
  assert.deepEqual([b1, a2p, a2, a1p].map((l) => cellPoints(g, l, real)), [6, 4.5, 3, 1.5]);
  g.cellOverride = true;
  setCellPoints(g, a2p, real, 5.2);
  assert.equal(cellPoints(g, a2p, real), 5);
  setCellPoints(g, b1, real, 3);
  assert.equal(cellPoints(g, b1, real), 6);
  g.cellOverride = false;
  assert.equal(cellPoints(g, a2p, real), 4.5);
  g.cellOverride = true;
  resetCellPoints(g, a2p, real);
  assert.equal(cellPoints(g, a2p, real), 4.5);
  const all = Object.fromEntries(g.criteria.map((c) => [c.id, b1]));
  assert.equal(scoreStudent(g, { marks: all }).score, 20);
  assert.equal(scoreStudent(g, { marks: { ...all, [real]: a2p, [coh]: a2 } }).score, 16.5);
});

// ---- Migration ------------------------------------------------------------------------

function v2Skills() {
  return {
    id: 'g',
    type: 'competences',
    target: 20,
    convert: false,
    categoryComments: true,
    rows: [
      { id: 'r1', level: 'A1', categories: [{ id: 'a', name: 'Prononciation', descriptor: 'p1', weight: 1 }, { id: 'b', name: 'Lexique', descriptor: 'l1', weight: 1 }] },
      { id: 'r2', level: 'A2', categories: [{ id: 'c', name: 'Grammaire', descriptor: 'g2', weight: 2 }, { id: 'd', name: 'lexique ', descriptor: 'l2', weight: 1 }] },
      { id: 'r3', level: 'A2+', categories: [{ id: 'e', name: 'Grammaire', descriptor: 'g3', weight: 2 }, { id: 'f', name: 'Prononciation', descriptor: 'p3', weight: 1 }] },
    ],
    levels: [],
    criteria: [],
    cells: {},
  };
}

test('0.2 template: items sharing a name become one category', () => {
  const g = migrateGrid(v2Skills());
  assert.equal(g.model, 3);
  assert.equal(g.useCategories, true);
  assert.equal(g.legacy, undefined);
  assert.deepEqual(g.categories.map((c) => c.name), ['Prononciation', 'Lexique', 'Grammaire']);
  assert.deepEqual(g.categories.map((c) => c.rows.map((r) => r.level)), [['A1', 'A2+'], ['A1', 'A2'], ['A2', 'A2+']]);
  assert.deepEqual(g.categories.map((c) => c.importance), [0, 0, 4]);
  assert.equal(scaleInfo(g).total, 20);
  assert.equal(g.rows, undefined);
});

test('0.2 graded assessment keeps its exact marks', () => {
  const e = { grid: v2Skills(), results: {} };
  const codes = ['6', '5', '4', '3', '2', '1', 'R', 'D'];
  const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
  for (let s = 0; s < 8; s++) {
    e.results[`s${s}`] = { marks: Object.fromEntries(ids.map((id, i) => [id, codes[(s + i) % codes.length]])), comments: { b: 'revoir', d: 'mots' }, comment: '' };
  }
  // Marks computed by version 0.2 for these students.
  const expected = [9.5, 6, 4, 5.5, 8.5, 10.5, 12.5, 12];
  migrateExam(e);
  assert.equal(e.grid.legacy, true);
  Object.values(e.results).forEach((r, i) => assert.equal(scoreStudent(e.grid, r).score, expected[i], `student ${i}`));
  const lex = e.grid.categories.find((c) => c.name === 'Lexique');
  assert.equal(e.results.s0.comments[lex.id], 'revoir\nmots');
});

test('0.1 points convert to weights with the same proportions', () => {
  assert.deepEqual(integerWeights([5, 5, 5, 5]), [1, 1, 1, 1]);
  assert.deepEqual(integerWeights([8, 4, 4, 4]), [2, 1, 1, 1]);
});

test('0.1 level grid keeps its manual cells', () => {
  const pal = { id: 'p', type: 'paliers', maxScore: 20, levels: [{ id: 'l1', level: 'B1' }, { id: 'l2', level: 'A2' }], criteria: [{ id: 'x', points: 12 }, { id: 'y', points: 8 }], cells: { l1: { x: { ratio: 0.5, pinned: true } }, l2: { x: { ratio: 0.4, pinned: true } } } };
  migrateGrid(pal);
  assert.deepEqual(pal.criteria.map((c) => c.importance), [2, 0]);
  assert.equal(pal.cellOverride, true);
  assert.equal(pal.cells.l1.x.pinned, false);
  assert.equal(scaleInfo(pal).critMax.x, 12);
  assert.equal(cellPoints(pal, 'l2', 'x'), 5);
});

test('exams copy the grid', () => {
  const g = newGrid({ name: 't', type: 'competences', presetId: '5e', categoryNames: ['Grammaire', 'Lexique'] });
  const e = newExam({ name: 'e', classId: 'c', grid: g });
  e.grid.categories[0].name = 'changed';
  assert.equal(g.categories[0].name, 'Grammaire');
  assert.equal(g.categories[0].rows.length, 4);
  assert.deepEqual(emptyResult(), { marks: {}, comments: {}, comment: '', partial: {}, adjustments: [] });
});

test('rounding helpers', () => {
  assert.equal(roundTo(14.24, 0.5), 14);
  assert.equal(roundTo(14.25, 0.5), 14.5);
  assert.equal(snapHalf(2.3), 2.5);
});

test('name splitting', () => {
  assert.deepEqual(splitFullName('EJANGUE ESSAKA Darnell'), { lastName: 'EJANGUE ESSAKA', firstName: 'Darnell' });
  assert.deepEqual(splitFullName('SIDIBÉ Maïssa'), { lastName: 'SIDIBÉ', firstName: 'Maïssa' });
  assert.deepEqual(splitFullName('Jean-Marie DUPONT'), { lastName: 'DUPONT', firstName: 'Jean-Marie' });
  assert.deepEqual(splitFullName("D'ALMEIDA Anne Sophie"), { lastName: "D'ALMEIDA", firstName: 'Anne Sophie' });
});

test('pronote export', { skip: !process.env.PRONOTE_CSV }, () => {
  const text = decodeBytes(readFileSync(process.env.PRONOTE_CSV));
  const { students, className, error } = extractStudents(text);
  assert.equal(error, null);
  assert.equal(students.length, 24);
  assert.equal(className, '');
  assert.deepEqual(students[0], { lastName: 'BATHILY', firstName: 'Ibrahima' });
  assert.deepEqual(students[11], { lastName: 'ISACCO LENOBLE', firstName: 'Clara' });
});

test('simple csv with separate columns and class', () => {
  const text = 'Nom,Prénom,Classe\nMARTIN,Léa,5A\nDURAND,Tom,5A\n';
  const r = extractStudents(text);
  assert.equal(r.className, '5A');
  assert.deepEqual(r.students[1], { lastName: 'DURAND', firstName: 'Tom' });
});

test('windows-1252 decoding', () => {
  const bytes = new Uint8Array([0x45, 0x6c, 0xe8, 0x76, 0x65, 0x73]);
  assert.equal(decodeBytes(bytes), 'Elèves');
});

// ---- Group work -------------------------------------------------------------------------

import { roleMap, examScore, examAverage, fillRandomly, assignStudent, newGroup, groupSlots, groupSize, placeStudent, moveStudent, addToGroup, moveGroup, groupNumbers, clearSlot } from '../src/lib/groups.js';

function interviewExam() {
  const g = newGrid({ name: 'Interview', type: 'competences', presetId: 'empty', roleNames: ['Intervieweur', 'Monstre'], roleGrids: true });
  g.categories[0].rows = ['A1', 'A1', 'A2', 'A2', 'B1'].map((l) => newRow(l));
  g.categories[1].rows = ['A1', 'A1', 'A2', 'A2'].map((l) => newRow(l));
  const e = newExam({ name: 'e', classId: 'c', grid: g });
  return e;
}

test('group work: each role is graded on the whole target', () => {
  const e = interviewExam();
  const g = e.grid;
  assert.equal(g.groupWork, true);
  const info = scaleInfo(g);
  assert.deepEqual(g.categories.map((c) => info.catMax[c.id]), [20, 20]);
  assert.deepEqual(g.categories[0].rows.map((r) => info.rowMax[r.id]), [4, 4, 4, 4, 4]);
  assert.deepEqual(g.categories[1].rows.map((r) => info.rowMax[r.id]), [5, 5, 5, 5]);
  assert.equal(info.total, 20);
  const [inter, monstre] = g.categories;
  const grp = newGroup(g);
  e.groups.push(grp);
  assignStudent(e, grp, inter.id, 0, 'giovani');
  assignStudent(e, grp, monstre.id, 0, 'illyes');
  e.results.giovani = { marks: Object.fromEntries(inter.rows.map((r) => [r.id, '6'])), comments: {}, comment: '' };
  e.results.illyes = { marks: Object.fromEntries(monstre.rows.map((r, i) => [r.id, i < 2 ? '6' : '1'])), comments: {}, comment: '' };
  assert.equal(examScore(e, 'giovani').score, 20);
  assert.equal(examScore(e, 'illyes').score, 10);
  assert.equal(examScore(e, 'illyes').status, 'complete');
  assert.equal(examScore(e, 'nobody').status, 'noRole');
  assert.equal(examAverage(e, ['giovani', 'illyes', 'nobody']), 15);
  // Moving a student removes them from their previous slot.
  assignStudent(e, grp, inter.id, 0, 'illyes');
  assert.deepEqual(roleMap(e), { illyes: { roleId: inter.id, groupId: grp.id, groupIndex: 0 } });
});

test('group work: random groups fill every slot, then new groups', () => {
  const e = interviewExam();
  e.grid.categories[1].count = 2;
  assert.equal(groupSize(e.grid), 3);
  const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
  let seed = 1;
  fillRandomly(e, ids, () => ((seed = (seed * 16807) % 2147483647) / 2147483647));
  assert.equal(e.groups.length, 3);
  const map = roleMap(e);
  assert.deepEqual(Object.keys(map).sort(), ids);
  assert.equal(groupSlots(e.grid, e.groups[2]).filter((s) => s.studentId).length, 1);
  // A second call places nobody twice.
  fillRandomly(e, ids);
  assert.equal(e.groups.length, 3);
});

test('group work without roles: same sheet for every member, graded separately', () => {
  const g = newGrid({ name: 'Dialogue', type: 'competences', presetId: '3e', groupWork: true, groupSize: 2 });
  assert.equal(g.groupWork, true);
  assert.equal(g.useRoles, false);
  assert.equal(groupSize(g), 2);
  const e = newExam({ name: 'e', classId: 'c', grid: g });
  fillRandomly(e, ['a', 'b', 'c']);
  assert.equal(e.groups.length, 2);
  const rows = e.grid.categories[0].rows;
  e.results.a = { marks: Object.fromEntries(rows.map((r) => [r.id, '6'])), comments: {}, comment: '' };
  e.results.b = { marks: Object.fromEntries(rows.map((r) => [r.id, '4'])), comments: {}, comment: '' };
  assert.equal(examScore(e, 'a').score, 20);
  assert.equal(examScore(e, 'b').score, 12);
  assert.equal(examScore(e, 'c').status, 'empty');
  assert.equal(examScore(e, 'z').status, 'noRole');
  assert.equal(scaleInfo(e.grid).total, 20);
});

test('0.4 to 0.7 group grids keep one grid per role', () => {
  const g = newGrid({ name: 'x', type: 'competences', presetId: 'empty', roleNames: ['A', 'B'], roleGrids: true });
  delete g.useRoles;
  delete g.roleGrids;
  delete g.roles;
  migrateGrid(g);
  assert.equal(g.useRoles, true);
  assert.equal(g.roleGrids, true);
  assert.deepEqual(g.roles, []);
  assert.deepEqual(rolesOf(g).map((r) => r.name), ['A', 'B']);
  const plain = newGrid({ name: 'y', type: 'competences', presetId: '5e' });
  delete plain.roleGrids;
  migrateGrid(plain);
  assert.equal(plain.roleGrids, false);
});

test('a student can be in several groups with one sheet, and one role', () => {
  const e = interviewExam();
  const [inter, monstre] = e.grid.categories;
  const g1 = newGroup(e.grid);
  const g2 = newGroup(e.grid);
  e.groups.push(g1, g2);
  assert.deepEqual(placeStudent(e, g1, inter.id, 0, 'ana'), { ok: true });
  assert.deepEqual(placeStudent(e, g2, inter.id, 0, 'ana'), { ok: true });
  assert.deepEqual(groupNumbers(e), { ana: [1, 2] });
  // Same role everywhere.
  assert.deepEqual(placeStudent(e, g2, monstre.id, 0, 'ana'), { ok: false, reason: 'role', roleId: inter.id });
  // Marks are shared: one result per student.
  e.results.ana = { marks: Object.fromEntries(inter.rows.map((r) => [r.id, '6'])), comments: {}, comment: '' };
  assert.equal(examScore(e, 'ana').score, 20);
  // Only once per group: placing again in the same group moves them within it.
  e.grid.categories[0].count = 2;
  placeStudent(e, g1, inter.id, 1, 'ana');
  assert.deepEqual(g1.slots[inter.id], [null, 'ana']);
});

test('moving between slots swaps students when roles allow', () => {
  const e = newExam({ name: 'e', classId: 'c', grid: newGrid({ name: 'd', type: 'competences', presetId: '3e', groupWork: true, groupSize: 2 }) });
  const g1 = newGroup(e.grid);
  const g2 = newGroup(e.grid);
  e.groups.push(g1, g2);
  placeStudent(e, g1, 'member', 0, 'a');
  placeStudent(e, g2, 'member', 0, 'b');
  assert.deepEqual(moveStudent(e, { groupId: g1.id, roleId: 'member', index: 0 }, { groupId: g2.id, roleId: 'member', index: 0 }), { ok: true });
  assert.deepEqual([g1.slots.member, g2.slots.member], [['b', null], ['a', null]]);
  assert.deepEqual(addToGroup(e, g1, 'c'), { ok: true });
  assert.deepEqual(g1.slots.member, ['b', 'c']);
  assert.deepEqual(addToGroup(e, g1, 'd'), { ok: false, reason: 'full', roleId: null });
  clearSlot(e, { groupId: g1.id, roleId: 'member', index: 1 });
  assert.deepEqual(g1.slots.member, ['b', null]);
  moveGroup(e, 1, 0);
  assert.equal(e.groups[0].id, g2.id);
  // Swapping across roles is refused and nothing changes.
  const r = interviewExam();
  const [inter, monstre] = r.grid.categories;
  const h = newGroup(r.grid);
  r.groups.push(h);
  placeStudent(r, h, inter.id, 0, 'x');
  // x is also an interviewer in another group, so x cannot become a monster.
  const h2 = newGroup(r.grid);
  r.groups.push(h2);
  placeStudent(r, h2, inter.id, 0, 'x');
  const k = newGroup(r.grid);
  r.groups.push(k);
  placeStudent(r, k, monstre.id, 0, 'y');
  const res = moveStudent(r, { groupId: k.id, roleId: monstre.id, index: 0 }, { groupId: h.id, roleId: inter.id, index: 0 });
  assert.equal(res.ok, false);
  assert.deepEqual([h.slots[inter.id][0], k.slots[monstre.id][0]], ['x', 'y']);
});

import { studentAcquisition, acquisitionOf, meanAcquisition } from '../src/lib/scoring.js';

test('acquisition average: weighted by points, per category, R counts as lowest', () => {
  const g = skills([{ name: 'Grammaire', imp: 4, rows: [0, 0] }, { name: 'Lexique', rows: [0, 0] }]);
  const marks = { c0r0: '6', c0r1: '6', c1r0: '2', c1r1: 'R' };
  const a = studentAcquisition(g, { marks });
  assert.equal(a.byCategory.c0.code, '6');
  assert.equal(a.byCategory.c0.value, 6);
  // Lexique: steps 1 and 0, weighted by the points of each row (6.5 pts split 3.5 / 3).
  const li = scaleInfo(g);
  assert.ok(Math.abs(a.byCategory.c1.value - (1 + li.rowMax.c1r0 / (li.rowMax.c1r0 + li.rowMax.c1r1))) < 1e-9);
  assert.equal(a.byCategory.c1.code, '2');
  // Whole sheet: Grammaire weighs twice as much.
  const info = scaleInfo(g);
  const w = (id) => info.rowMax[id];
  const expected = (5 * w('c0r0') + 5 * w('c0r1') + 1 * w('c1r0')) / (w('c0r0') + w('c0r1') + w('c1r0') + w('c1r1')) + 1;
  assert.ok(Math.abs(a.overall.value - expected) < 1e-9);
  assert.equal(a.overall.code, String(Math.floor(expected - 1 + 0.5) + 1));
  // Absent and exempt rows are left out, nothing graded gives null.
  assert.equal(studentAcquisition(g, { marks: { c0r0: 'A', c0r1: 'D' } }).overall, null);
  assert.equal(acquisitionOf([], {}), null);
  assert.equal(meanAcquisition([{ value: 6 }, { value: 4 }, null]).code, '5');
  assert.equal(studentAcquisition(newGrid({ name: 'p', type: 'paliers', presetId: '3e' }), { marks: {} }), null);
});

import { summaryColumns, rowMark, renderSummary } from '../src/lib/printSummary.js';

test('summary: ticked skills get their own column, per role, with the class average', () => {
  const g = skills([{ name: 'Grammaire', rows: [0, 0] }, { name: 'Lexique', rows: [0] }]);
  assert.deepEqual(summaryColumns(g), []);
  g.categories[0].rows[1].inSummary = true;
  g.categories[1].rows[0].inSummary = true;
  const info = scaleInfo(g);
  const rows = summaryColumns(g, info);
  assert.deepEqual(rows.map((it) => it.id), ['c0r1', 'c1r0']);
  assert.deepEqual(rowMark(g, info, rows[0], { c0r1: '6' }), { kind: 'level', mark: '6', earned: info.rowMax.c0r1, acq: acquisitionOf([rows[0]], { c0r1: '6' }) });
  assert.equal(rowMark(g, info, rows[0], { c0r1: 'R' }).earned, 0);
  assert.equal(rowMark(g, info, rows[0], { c0r1: 'A' }).earned, null);
  assert.equal(rowMark(g, info, rows[0], {}).kind, 'none');
  const e = newExam({ name: 'e', classId: 'c', grid: g });
  e.results = { a: { marks: { c0r0: '6', c0r1: '6', c1r0: '4' } }, b: { marks: { c0r0: '2', c0r1: '2', c1r0: 'A' } } };
  const html = renderSummary({ exam: e, cls: { name: '5e A' }, students: [{ id: 'a', lastName: 'A', firstName: 'a' }, { id: 'b', lastName: 'B', firstName: 'b' }], lang: 'fr' });
  assert.equal((html.match(/<th class="rc/g) || []).length, 2);
  // Two students and the class average row, each with two skill cells.
  assert.equal((html.match(/<td class="[^"]*\brc\b/g) || []).length, 6);
  // Role grids: a skill of another role shows a dash.
  const r = interviewExam();
  r.grid.categories[0].rows[0].inSummary = true;
  const ri = scaleInfo(r.grid);
  assert.equal(rowMark(r.grid, ri, summaryColumns(r.grid, ri)[0], {}, r.grid.categories[1].id).kind, 'other');
});

import { splitRoleGrids, mergeRoleGrids, roleGridsIdentical } from '../src/lib/groups.js';
import { hasRoles, usesRoles, rowsOf } from '../src/lib/bareme.js';
import { rolesOf } from '../src/lib/groups.js';

test('roles: same grid for every role by default, the role is only a name', () => {
  const g = newGrid({ name: 'r', type: 'competences', presetId: '3e', roleNames: ['Pour', 'Contre'], categoryNames: ['Langue', 'Interaction'] });
  assert.equal(hasRoles(g), true);
  assert.equal(usesRoles(g), false);
  assert.deepEqual(rolesOf(g).map((r) => r.name), ['Pour', 'Contre']);
  assert.deepEqual(g.categories.map((c) => c.name), ['Langue', 'Interaction']);
  assert.equal(scaleInfo(g).total, 20);
  const e = newExam({ name: 'e', classId: 'c', grid: g });
  e.groups = [{ id: 'g1', slots: { [g.roles[0].id]: ['a'], [g.roles[1].id]: ['b'] } }];
  const all = rowsOf(g);
  e.results.a = { marks: Object.fromEntries(all.map((r) => [r.id, '6'])), comments: {}, comment: '' };
  e.results.b = { marks: Object.fromEntries(all.map((r) => [r.id, '6'])), comments: {}, comment: '' };
  assert.equal(examScore(e, 'a').score, 20);
  assert.equal(examScore(e, 'b').score, 20);
  // No role conflict: the sheet is the same whatever the role.
  e.groups.push({ id: 'g2', slots: { [g.roles[0].id]: [null], [g.roles[1].id]: [null] } });
  assert.equal(addToGroup(e, e.groups[1], 'a').ok, true);
});

test('roles: switching between one grid per role and the same grid keeps the marks', () => {
  const g = newGrid({ name: 'r', type: 'competences', presetId: 'empty', roleNames: ['R1', 'R2'], roleGrids: true });
  for (const c of g.categories) c.rows = [newRow('A2', 'Se présenter'), newRow('B1', "Qualité de l'oral")];
  g.categories[1].rows[1].inSummary = true;
  assert.equal(roleGridsIdentical(g), true);
  const e = newExam({ name: 'e', classId: 'c', grid: g });
  const [r1, r2] = e.grid.categories;
  e.groups = [{ id: 'g1', slots: { [r1.id]: ['a'], [r2.id]: ['b'] } }];
  e.results.a = { marks: { [r1.rows[0].id]: '6', [r1.rows[1].id]: '3' }, comments: { [r1.rows[1].id]: 'ok' }, comment: '' };
  e.results.b = { marks: { [r2.rows[0].id]: '4', [r2.rows[1].id]: '5' }, comments: {}, comment: '' };
  const before = ['a', 'b'].map((id) => examScore(e, id).score);
  // Two columns become one in the summary even before merging.
  assert.equal(summaryColumns(e.grid).length, 1);
  mergeRoleGrids(e.grid, e);
  assert.equal(usesRoles(e.grid), false);
  assert.deepEqual(e.grid.roles.map((r) => r.name), ['R1', 'R2']);
  assert.equal(rowsOf(e.grid).length, 2);
  assert.equal(rowsOf(e.grid)[1].inSummary, true);
  assert.deepEqual(['a', 'b'].map((id) => examScore(e, id).score), before);
  assert.equal(e.results.a.comments[rowsOf(e.grid)[1].id], 'ok');
  // And back: each role gets a copy of the rows, marks follow the role.
  splitRoleGrids(e.grid, e);
  assert.equal(usesRoles(e.grid), true);
  assert.deepEqual(e.grid.categories.map((c) => c.name), ['R1', 'R2']);
  assert.deepEqual(['a', 'b'].map((id) => examScore(e, id).score), before);
  assert.equal(Object.keys(e.results.b.marks).every((id) => e.grid.categories[1].rows.some((r) => r.id === id)), true);
});

test('roles: different role grids keep only the rows that match when merged', () => {
  const g = newGrid({ name: 'r', type: 'competences', presetId: 'empty', roleNames: ['R1', 'R2'], roleGrids: true });
  g.categories[0].rows = [newRow('A1', 'x'), newRow('A2', 'y')];
  g.categories[1].rows = [newRow('A1', 'x'), newRow('A2', 'z')];
  assert.equal(roleGridsIdentical(g), false);
  const e = newExam({ name: 'e', classId: 'c', grid: g });
  const [r1, r2] = e.grid.categories;
  e.groups = [{ id: 'g1', slots: { [r1.id]: ['a'], [r2.id]: ['b'] } }];
  e.results.b = { marks: { [r2.rows[0].id]: '6', [r2.rows[1].id]: '6' }, comments: {}, comment: '' };
  mergeRoleGrids(e.grid, e);
  assert.deepEqual(Object.keys(e.results.b.marks), [rowsOf(e.grid)[0].id]);
});

import { partialPoints } from '../src/lib/bareme.js';
import { adjustmentTotal } from '../src/lib/scoring.js';

test('level grid: a level partly reached gives half of the step from the level below', () => {
  const g = newGrid({ name: 'Banksy', type: 'paliers', presetId: '3e' });
  g.criteria = [newCriterion('Réalisation', 2), newCriterion('Cohérence'), newCriterion('Grammaire'), newCriterion('Lexique', -1), newCriterion('Prononciation', -1)];
  const [b1, a2p, a2, a1p] = g.levels.map((l) => l.id);
  const [real, coh] = g.criteria.map((c) => c.id);
  // Cohérence: 4, 3, 2, 1 points.
  assert.deepEqual([b1, a2p, a2, a1p].map((l) => partialPoints(g, l, coh)), [3.5, 2.5, 1.5, 0.5]);
  // Réalisation: 6, 4.5, 3, 1.5 points. Steps of 1.5 are rounded down to the half point.
  assert.deepEqual([b1, a2p, a2, a1p].map((l) => partialPoints(g, l, real)), [5, 3.5, 2, 0.5]);
  const all = Object.fromEntries(g.criteria.map((c) => [c.id, b1]));
  assert.equal(scoreStudent(g, { marks: all }).score, 20);
  assert.equal(scoreStudent(g, { marks: all, partial: { [coh]: true } }).score, 19.5);
  // The flag is ignored on a special mark.
  assert.equal(scoreStudent(g, { marks: { ...all, [coh]: 'R' }, partial: { [coh]: true } }).score, 16);
});

test('bonus and penalties: added to the mark, never below 0, possibly above the target', () => {
  const g = skills([{ name: 'A', rows: [0, 0] }]);
  const all = { c0r0: '4', c0r1: '4' };
  const base = scoreStudent(g, { marks: all }).score;
  assert.equal(adjustmentTotal({ adjustments: [{ points: 1 }, { points: -0.5 }, { points: 'x' }] }), 0.5);
  const s = scoreStudent(g, { marks: all, adjustments: [{ reason: 'Participation', points: 1.5 }, { reason: 'Retard', points: -0.5 }] });
  assert.equal(s.base, base);
  assert.equal(s.adjust, 1);
  assert.equal(s.score, base + 1);
  // Above the maximum: allowed, the teacher is warned while grading.
  assert.equal(scoreStudent(g, { marks: { c0r0: '6', c0r1: '6' }, adjustments: [{ points: 2 }] }).score, 22);
  assert.equal(scoreStudent(g, { marks: { c0r0: '1', c0r1: '1' }, adjustments: [{ points: -3 }] }).score, 0);
  // Nothing graded or absent: no mark, no bonus.
  assert.equal(scoreStudent(g, { marks: {}, adjustments: [{ points: 2 }] }).score, null);
  assert.equal(scoreStudent(g, { marks: { c0r0: 'A', c0r1: 'A' }, adjustments: [{ points: 2 }] }).score, null);
  // Summary: one column for bonus and penalties.
  const e = newExam({ name: 'e', classId: 'c', grid: g });
  e.results = { a: { marks: all, adjustments: [{ id: 'x', reason: 'Participation', points: 1 }] }, b: { marks: all } };
  const html = renderSummary({ exam: e, cls: { name: '5e A' }, students: [{ id: 'a', lastName: 'A', firstName: 'a' }, { id: 'b', lastName: 'B', firstName: 'b' }], lang: 'fr' });
  assert.match(html, /Bonus \/ malus/);
  assert.match(html, /<td class="num adj">\+1<\/td>/);
});

import { markLevel, classAverage } from '../src/lib/scoring.js';

test('level grids: the colour follows the mark', () => {
  assert.deepEqual([0, 4, 8, 10, 12, 16, 20].map((v) => markLevel(v, 20)), ['1', '2', '3', '4', '4', '5', '6']);
  assert.equal(markLevel(null, 20), null);
});

test('off topic: the mark is 0 whatever the colours and the bonus, and counts in the average', () => {
  const g = skills([{ name: 'A', rows: [0, 0] }]);
  const r = { marks: { c0r0: '6', c0r1: '6' }, adjustments: [{ points: 2 }], offTopic: true };
  const s = scoreStudent(g, r);
  assert.equal(s.status, 'offtopic');
  assert.equal(s.score, 0);
  assert.equal(s.adjust, 0);
  assert.equal(scoreStudent(g, { marks: {}, offTopic: true }).score, 0);
  assert.equal(classAverage(g, { a: r, b: { marks: { c0r0: '6', c0r1: '6' } } }, ['a', 'b']), 10);
  const e = newExam({ name: 'e', classId: 'c', grid: g });
  e.results = { a: r };
  const html = renderSummary({ exam: e, cls: { name: '5e A' }, students: [{ id: 'a', lastName: 'A', firstName: 'a' }], lang: 'fr' });
  assert.match(html, /<strong>0<\/strong> <small class="muted">Hors sujet<\/small>/);
});

import { classLevel, groupExams, examThemes, allThemes } from '../src/lib/organize.js';

test('organize: assessments by class, level, grid and theme', () => {
  const c3 = { id: 'c3', name: '3E', students: [] };
  const c5 = { id: 'c5', name: '5e A', students: [] };
  const cx = { id: 'cx', name: 'Atelier', students: [] };
  assert.deepEqual([c3, c5, cx, { name: '301' }, { name: 'Atelier', level: '4e' }].map(classLevel), ['3e', '5e', '', '3e', '4e']);
  const gA = newGrid({ name: 'Oral', type: 'competences', presetId: '5e' });
  gA.themes = ['Heroes', 'Environment'];
  const gB = newGrid({ name: 'Écrit', type: 'competences', presetId: '3e' });
  const e1 = newExam({ name: 'e1', date: '2026-11-10', classId: 'c3', grid: gA });
  const e2 = newExam({ name: 'e2', date: '2026-11-09', classId: 'c5', grid: gB });
  const e3 = newExam({ name: 'e3', date: '2026-11-08', classId: 'cx', grid: gA });
  const ctx = { classes: [c3, c5, cx], grids: [gA, gB], labels: { noLevel: 'Sans niveau', noTheme: 'Sans thème' } };
  const list = [e1, e2, e3];
  const view = (by) => groupExams(list, by, ctx).map((g) => `${g.label}:${g.exams.map((e) => e.name).join(',')}`);
  assert.deepEqual(view('date'), [':e1,e2,e3']);
  assert.deepEqual(view('class'), ['3E:e1', '5e A:e2', 'Atelier:e3']);
  assert.deepEqual(view('level'), ['5e:e2', '3e:e1', 'Sans niveau:e3']);
  assert.deepEqual(view('grid'), ['Écrit:e2', 'Oral:e1,e3']);
  assert.deepEqual(view('theme'), ['Environment:e1,e3', 'Heroes:e1,e3', 'Sans thème:e2']);
  // Themes follow the grid, even for assessments made before the theme was added.
  gB.themes = ['Heroes'];
  assert.deepEqual(view('theme'), ['Environment:e1,e3', 'Heroes:e1,e2,e3']);
  // Grid deleted: the assessment keeps the themes of its copy.
  assert.deepEqual(examThemes(e1, [gB]), ['Heroes', 'Environment']);
  assert.deepEqual(allThemes([gA, gB]), ['Environment', 'Heroes']);
});

test('summary of a level grid: each criterion in the colour of its points', () => {
  const g = newGrid({ name: 'CE', type: 'paliers', presetId: '3e' });
  g.criteria = [newCriterion('Compréhension globale')];
  const [top, , , low] = g.levels.map((l) => l.id);
  const c = g.criteria[0].id;
  const e = newExam({ name: 'e', classId: 'c', grid: g });
  e.results = { a: { marks: { [c]: top } }, b: { marks: { [c]: low } } };
  const html = renderSummary({ exam: e, cls: { name: '5B' }, students: [{ id: 'a', lastName: 'A', firstName: 'a' }, { id: 'b', lastName: 'B', firstName: 'b' }], lang: 'fr' });
  assert.match(html, /class="acq sum pal" style="--c:[^"]+"><span class="pal-v">20 <small>\(B1\)<\/small><\/span><span class="acq-label">Très bonne maîtrise/);
  assert.match(html, /<span class="pal-v">5 <small>\(A1\+\)<\/small><\/span><span class="acq-label">Début de maîtrise/);
});

import { critHeaderGroups, enableCritCategories, disableCritCategories, sortCriteria } from '../src/lib/bareme.js';

test('level grids with categories: the target is shared between categories, then their criteria', () => {
  const g = newGrid({ name: 'Débat', type: 'paliers', presetId: '3e', categoryNames: ['Tâche', 'Langue'] });
  assert.equal(g.useCategories, true);
  const [tache, langue] = g.critCategories;
  g.criteria = [
    { ...newCriterion('Réalisation', 2), categoryId: tache.id },
    { ...newCriterion('Grammaire'), categoryId: langue.id },
    { ...newCriterion('Cohérence'), categoryId: tache.id },
    { ...newCriterion('Lexique'), categoryId: langue.id },
    { ...newCriterion('Prononciation', -1), categoryId: langue.id },
  ];
  sortCriteria(g);
  assert.deepEqual(g.criteria.map((c) => c.name), ['Réalisation', 'Cohérence', 'Grammaire', 'Lexique', 'Prononciation']);
  let info = scaleInfo(g);
  // Equal categories: 10 points each, whatever the number of criteria.
  assert.equal(info.catMax[tache.id], 10);
  assert.equal(info.catMax[langue.id], 10);
  assert.deepEqual(g.criteria.map((c) => info.critMax[c.id]), [6, 4, 3.5, 3.5, 3]);
  assert.equal(info.total, 20);
  // Weight of a category: Langue +4 = 8 parts against 4.
  langue.importance = 4;
  info = scaleInfo(g);
  assert.equal(info.catMax[tache.id], 6.5);
  assert.equal(info.catMax[langue.id], 13.5);
  assert.equal(info.total, 20);
  // Maximum mark only with every category at its maximum.
  const top = g.levels[0].id;
  const all = Object.fromEntries(g.criteria.map((c) => [c.id, top]));
  assert.equal(scoreStudent(g, { marks: all }).score, 20);
  assert.equal(scoreStudent(g, { marks: { ...all, [g.criteria[0].id]: g.levels[1].id } }).score < 20, true);
  // Headers: one per category, with its points.
  assert.deepEqual(critHeaderGroups(g, info).map((h) => [h.name, h.span, h.max]), [['Tâche', 2, 6.5], ['Langue', 3, 13.5]]);
  // Empty category: warned, no points.
  g.critCategories.push({ id: 'empty', name: 'Vide', importance: 0 });
  info = scaleInfo(g);
  assert.equal(info.catMax.empty, 0);
  assert.equal(info.total, 20);
  assert.ok(info.warnings.some((w) => w.type === 'emptyCategory'));
});

test('level grids: categories on and off, old group headers become categories', () => {
  const g = newGrid({ name: 'Banksy', type: 'paliers', presetId: '3e' });
  g.criteria = [Object.assign(newCriterion('Réalisation'), { group: '' }), Object.assign(newCriterion('Grammaire'), { group: 'Langue' }), Object.assign(newCriterion('Lexique'), { group: 'Langue' })];
  migrateGrid(g);
  // Before: display only, the points do not depend on the groups.
  assert.deepEqual(critHeaderGroups(g).map((h) => [h.name, h.span]), [['', 1], ['Langue', 2]]);
  enableCritCategories(g, (n) => `Catégorie ${n}`);
  assert.deepEqual(g.critCategories.map((c) => c.name), ['Catégorie 1', 'Langue']);
  assert.equal(g.criteria.every((c) => c.group === undefined), true);
  assert.equal(scaleInfo(g).catMax[g.critCategories[0].id], 10);
  disableCritCategories(g);
  assert.equal(g.useCategories, false);
  assert.equal(scaleInfo(g).total, 20);
  assert.deepEqual(critHeaderGroups(g).map((h) => h.name), ['', '', '']);
  // Duplicating keeps each criterion in its category.
  const h = newGrid({ name: 'x', type: 'paliers', presetId: '3e', categoryNames: ['A', 'B'] });
  const d = duplicateGrid(h, ' (copie)');
  assert.deepEqual(d.criteria.map((c) => d.critCategories.findIndex((cat) => cat.id === c.categoryId)), [0, 1]);
  assert.notEqual(d.critCategories[0].id, h.critCategories[0].id);
});

import { isSynthetic, makeSynthetic, syntheticDrops } from '../src/lib/bareme.js';
import { renderGridBlock } from '../src/lib/printRender.js';

test('synthetic skills grid: each category gets one acquisition level directly', () => {
  const g = newGrid({ name: 'Bilan', type: 'competences', presetId: '5e', synthetic: true, categoryNames: ['Compréhension orale', 'Expression orale', 'Compréhension écrite', 'Expression écrite'] });
  assert.equal(isSynthetic(g), true);
  assert.equal(g.useCategories, true);
  assert.deepEqual(g.categories.map((c) => c.rows.length), [1, 1, 1, 1]);
  assert.equal(g.categories[0].rows[0].level, 'A2+');
  const info = scaleInfo(g);
  assert.deepEqual(g.categories.map((c) => info.catMax[c.id]), [5, 5, 5, 5]);
  // Weight of a category.
  g.categories[1].importance = 4;
  const i2 = scaleInfo(g);
  assert.equal(i2.total, 20);
  assert.equal(i2.catMax[g.categories[1].id] > i2.catMax[g.categories[0].id], true);
  const marks = Object.fromEntries(g.categories.map((c, i) => [c.rows[0].id, ['6', '4', '5', '3'][i]]));
  const s = scoreStudent(g, { marks });
  assert.equal(s.status, 'complete');
  const acq = studentAcquisition(g, { marks });
  assert.equal(acq.byCategory[g.categories[0].id].code, '6');
  // Printed: one line per category, with its name, no category header rows.
  const html = renderGridBlock({ grid: g, student: { lastName: 'A', firstName: 'a' }, result: { marks }, lang: 'fr' });
  assert.equal((html.match(/class="syn-name"/g) || []).length, 4);
  assert.equal((html.match(/class="cat-row"/g) || []).length, 0);
});

test('synthetic: switching from a detailed grid keeps the first row of each category', () => {
  const g = skills([{ name: 'A', rows: [0, 0, 0] }, { name: 'B', rows: [0] }]);
  assert.equal(syntheticDrops(g), 2);
  makeSynthetic(g, (n) => `Catégorie ${n}`);
  assert.deepEqual(g.categories.map((c) => c.rows.map((r) => r.id)), [['c0r0'], ['c1r0']]);
  assert.equal(isSynthetic(g), true);
  // Without categories: the single list becomes one named category.
  const h = newGrid({ name: 'x', type: 'competences', presetId: '5e' });
  makeSynthetic(h, (n) => `Catégorie ${n}`);
  assert.equal(h.useCategories, true);
  assert.equal(h.categories[0].name, 'Catégorie 1');
  assert.equal(h.categories[0].rows.length, 1);
  // Back to detailed: nothing is lost.
  h.synthetic = false;
  assert.equal(isSynthetic(h), false);
  assert.equal(h.categories[0].rows.length, 1);
});

test('synthetic: a comment per line, printed under the line, also when the comment option is off', () => {
  const g = newGrid({ name: 'Bilan', type: 'competences', presetId: '5e', synthetic: true, categoryNames: ['CO', 'EE'] });
  assert.equal(g.categoryComments, false);
  const [r0, r1] = g.categories.map((c) => c.rows[0].id);
  const result = { marks: { [r0]: '5', [r1]: '3' }, comments: { [r0]: 'Très bonne écoute', [r1]: '' } };
  const html = renderGridBlock({ grid: g, student: { lastName: 'A', firstName: 'a' }, result, lang: 'fr' });
  assert.match(html, /<div class="cat-comment">Très bonne écoute<\/div>/);
  // A comment kept by category in 0.12.0 moves to its line.
  const e = newExam({ name: 'e', classId: 'c', grid: g });
  e.results = { a: { marks: {}, comments: { [e.grid.categories[1].id]: 'À revoir' } } };
  migrateExam(e);
  assert.deepEqual(e.results.a.comments, { [e.grid.categories[1].rows[0].id]: 'À revoir' });
});

import { sanitizeRich, toHtml, highlightsFor, richText, usedHighlights } from '../src/lib/richtext.js';

test('formatted text: plain comments, allowed tags only, highlights by kind', () => {
  assert.equal(toHtml('Bien.\nContinue <3'), '<p>Bien.</p><p>Continue &lt;3</p>');
  assert.equal(toHtml('<p>déjà</p>'), '<p>déjà</p>');
  assert.equal(
    sanitizeRich('<p class="x" onclick="y"><strong>Good</strong> <mark data-hl="grammar" style="color:red">he go</mark> <mark data-hl="evil">x</mark><script>alert(1)</script></p>'),
    '<p><strong>Good</strong> <mark data-hl="grammar">he go</mark> <mark>x</mark>alert(1)</p>',
  );
  assert.equal(richText('<p></p>'), '');
  assert.deepEqual([...usedHighlights('<mark data-hl="spelling">a</mark><mark data-hl="grammar">b</mark>')], ['spelling', 'grammar']);
  const g = newGrid({ name: 'x', type: 'paliers', presetId: '3e' });
  assert.deepEqual(highlightsFor(g), []);
  g.studentContent = true;
  assert.deepEqual(highlightsFor(g).map((h) => h.key), ['spelling', 'grammar', 'coherence', 'awkward']);
  g.contentMode = 'oral';
  assert.deepEqual(highlightsFor(g).map((h) => h.key), ['spelling', 'grammar', 'coherence', 'pronunciation', 'awkward']);
});

test('printed sheet: the production with its legend, the formatted comment', () => {
  const g = newGrid({ name: 'Oral', type: 'competences', presetId: '3e' });
  g.studentContent = true;
  g.contentMode = 'oral';
  const result = { marks: {}, content: '<p>I <mark data-hl="grammar">has</mark> a <mark data-hl="pronunciation">dog</mark>.</p>', comment: 'Bon travail.\n<b>Attention</b>' };
  const html = renderGridBlock({ grid: g, student: { lastName: 'A', firstName: 'a' }, result, lang: 'fr' });
  assert.match(html, /<div class="content">/);
  assert.match(html, /<mark data-hl="pronunciation">Prononciation<\/mark>/);
  assert.match(html, /<mark data-hl="grammar">has<\/mark>/);
  // An old plain comment stays as text.
  assert.match(html, /<div class="rich"><p>Bon travail\.<\/p><p>&lt;b&gt;Attention&lt;\/b&gt;<\/p><\/div>/);
  // Option off: nothing printed for the production.
  g.studentContent = false;
  assert.doesNotMatch(renderGridBlock({ grid: g, student: { lastName: 'A', firstName: 'a' }, result, lang: 'fr' }), /class="content"/);
});

import { ACTIVITIES, gridActivities, examActivities, toggleActivity } from '../src/lib/activities.js';

test('language activities: chosen on the grid, shown on the sheet, in a fixed order', () => {
  const g = newGrid({ name: 'Tâche finale', type: 'competences', presetId: '3e' });
  assert.deepEqual(gridActivities(g), []);
  toggleActivity(g, 'EE');
  toggleActivity(g, 'CO');
  assert.deepEqual(g.activities, ['CO', 'EE']);
  toggleActivity(g, 'EE');
  assert.deepEqual(g.activities, ['CO']);
  toggleActivity(g, 'XX');
  assert.deepEqual(g.activities, ['CO']);
  // Colours: all different, none of the acquisition colours.
  assert.equal(new Set(ACTIVITIES.map((a) => a.color)).size, ACTIVITIES.length);
  // An assessment without its own activities shows those of its grid.
  const e = newExam({ name: 'e', classId: 'c', grid: newGrid({ name: 'x', type: 'competences', presetId: '3e' }) });
  e.sourceGridId = g.id;
  assert.deepEqual(examActivities(e, [g]).map((a) => a.key), ['CO']);
  toggleActivity(e.grid, 'EOI');
  assert.deepEqual(examActivities(e, [g]).map((a) => a.key), ['EOI']);
  const html = renderGridBlock({ grid: g, blank: true, lang: 'fr' });
  assert.match(html, /<span class="act" style="--ac:#1d5fd6"><b>CO<\/b> Compréhension de l&#39;oral<\/span>|<span class="act" style="--ac:#1d5fd6"><b>CO<\/b> Compréhension de l'oral<\/span>/);
});

import { termOf, ensureClassColors, CLASS_COLORS, examProgress, filterExams, emptyFilters, activeFilterCount } from '../src/lib/organize.js';

test('organize: terms, class colours, progress and filters', () => {
  assert.deepEqual([termOf('2026-09-01'), termOf('2026-11-30'), termOf('2026-12-12'), termOf('2027-02-28'), termOf('2027-03-01'), termOf('2027-07-04')].map((x) => x.key), ['2026-1', '2026-1', '2026-2', '2026-2', '2026-3', '2026-3']);
  assert.equal(termOf(''), null);
  const classes = [{ id: 'b', name: '5B', students: [] }, { id: 'a', name: '3C', students: [], color: CLASS_COLORS[0] }, { id: 'c', name: '5C', students: [] }];
  ensureClassColors(classes);
  assert.deepEqual(classes.map((c) => c.color), [CLASS_COLORS[1], CLASS_COLORS[0], CLASS_COLORS[2]]);
  // Progress: nothing graded, some, everything.
  const g = skills([{ name: 'A', rows: [0] }]);
  const cls = { id: 'k', name: '3E', students: [{ id: 's1' }, { id: 's2' }] };
  const e = newExam({ name: 'Reunion', date: '2026-11-09', classId: 'k', grid: g });
  assert.equal(examProgress(e, cls, 20).status, 'todo');
  e.results.s1 = { marks: { c0r0: '5' } };
  const p = examProgress(e, cls, 20);
  assert.equal(p.status, 'progress');
  assert.equal(p.left, 1);
  e.results.s2 = { marks: { c0r0: 'A' } };
  assert.equal(examProgress(e, cls, 20).status, 'done');
  // Filters combine; archived assessments are hidden unless asked.
  const e2 = newExam({ name: 'Basquiat', date: '2026-12-11', classId: 'b', grid: g });
  e2.archived = true;
  const ctx = { classes: [...classes, cls], grids: [g], progress: (x) => examProgress(x, ctx.classes.find((c) => c.id === x.classId), 20) };
  assert.deepEqual(filterExams([e, e2], emptyFilters(), ctx).map((x) => x.name), ['Reunion']);
  assert.deepEqual(filterExams([e, e2], { ...emptyFilters(), archived: true }, ctx).map((x) => x.name), ['Reunion', 'Basquiat']);
  assert.deepEqual(filterExams([e, e2], { ...emptyFilters(), archived: true, classes: ['b'] }, ctx).map((x) => x.name), ['Basquiat']);
  assert.deepEqual(filterExams([e, e2], { ...emptyFilters(), archived: true, statuses: ['done'] }, ctx).map((x) => x.name), ['Reunion']);
  assert.deepEqual(filterExams([e, e2], { ...emptyFilters(), archived: true, search: 'réunion 3e' }, ctx).map((x) => x.name), ['Reunion']);
  assert.equal(activeFilterCount({ ...emptyFilters(), classes: ['b'], search: 'x' }), 2);
  // Grouping by term: most recent first.
  const groups = groupExams([e, e2], 'term', { classes: ctx.classes, grids: [g], labels: { term: (x) => `T${x.term}` } });
  assert.deepEqual(groups.map((x) => x.label), ['T2', 'T1']);
});

test('formatted text: several highlights on the same words stay nested', () => {
  const html = '<p>I <mark data-hl="spelling"><mark data-hl="grammar">goed</mark></mark> there.</p>';
  assert.equal(sanitizeRich(html), html);
  assert.deepEqual([...usedHighlights(html)].sort(), ['grammar', 'spelling']);
});

import { feedbackItems, feedbackSuggestions, hasFeedback } from '../src/lib/feedback.js';

test('feedback: strengths, what to work on and advice, suggested from the other students', () => {
  const r = { marks: {}, feedback: { strengths: ['Bonne prononciation', ' '], toWork: [''], advice: ['Relis-toi'] } };
  assert.deepEqual(feedbackItems(r, 'strengths'), ['Bonne prononciation']);
  assert.deepEqual(feedbackItems(r, 'toWork'), []);
  assert.equal(hasFeedback(r), true);
  assert.equal(hasFeedback({ marks: {} }), false);
  const e = { results: { a: r, b: { feedback: { strengths: ['bonne prononciation', 'Idées claires'] } }, c: { feedback: { strengths: ['Idées claires', 'Bonne prononciation'] } } } };
  assert.deepEqual(feedbackSuggestions(e, 'strengths'), ['Bonne prononciation', 'Idées claires']);
  // Printed: only the parts with lines, a remark after.
  const g = newGrid({ name: 'x', type: 'competences', presetId: '5e' });
  const html = renderGridBlock({ grid: g, student: { lastName: 'A', firstName: 'a' }, result: { ...r, comment: 'Vu en classe.' }, lang: 'fr' });
  assert.match(html, /<div class="feedback">/);
  assert.match(html, /Points forts<\/div><ul><li>Bonne prononciation<\/li><\/ul>/);
  assert.doesNotMatch(html, /À travailler/);
  assert.match(html, /Conseils<\/div><ul><li>Relis-toi<\/li><\/ul>/);
  assert.match(html, /Remarque :/);
  assert.ok(html.indexOf('class="feedback"') < html.indexOf('Remarque :'));
});

import { usedMissing } from '../src/lib/richtext.js';

test('missing word: kept with its kind, counted as text, in the printed legend', () => {
  const html = '<p>Banksy is <span class="miss" data-miss="grammar" onclick="x">&nbsp;&nbsp;</span> famous. <span data-miss="evil">x</span></p>';
  const clean = sanitizeRich(html);
  assert.equal(clean, '<p>Banksy is <span class="miss" data-miss="grammar">&nbsp;&nbsp;</span> famous. </p>');
  assert.deepEqual([...usedMissing(html)], ['grammar']);
  assert.equal(richText('<p><span class="miss" data-miss="grammar">&nbsp;&nbsp;</span></p>'), '‸');
  const g = newGrid({ name: 'x', type: 'competences', presetId: '5e' });
  g.studentContent = true;
  const out = renderGridBlock({ grid: g, student: { lastName: 'A', firstName: 'a' }, result: { marks: {}, content: html }, lang: 'fr' });
  assert.match(out, /class="miss-leg"><span class="miss"><\/span> Mot manquant/);
  assert.match(out, /data-miss="grammar"/);
});

import { nameMatches } from '../src/lib/search.js';

test('student search: accents, case, order and parts of compound names ignored', () => {
  const s = { lastName: 'DUBOIS LAMBERT', firstName: 'Chloé' };
  assert.ok(nameMatches(s, 'chloe'));
  assert.ok(nameMatches(s, 'lam'));
  assert.ok(nameMatches(s, 'Chlo dub'));
  assert.ok(nameMatches(s, ''));
  assert.ok(!nameMatches(s, 'dupont'));
  assert.ok(nameMatches({ lastName: "N'DIAYE", firstName: 'Awa' }, 'diaye'));
  assert.ok(nameMatches({ lastName: 'KONATÉ', firstName: 'Jean-Marc' }, 'marc'));
});

import { addUnnamed, assignUnnamed, examStudents, hasWork, nextUnnamedCode, removeUnnamed } from '../src/lib/unnamed.js';


test('copies without a name: listed after the class, counted, then given to a student', () => {
  const g = newGrid({ name: 'x', type: 'competences', presetId: '5e' });
  const cls = { id: 'c', name: '5e A', students: [{ id: 'b', lastName: 'B', firstName: 'b' }, { id: 'a', lastName: 'A', firstName: 'a' }] };
  const exam = { id: 'e', grid: g, classId: 'c', results: {} };
  assert.equal(nextUnnamedCode(exam, 'Sans nom'), 'Sans nom 1');
  const u = addUnnamed(exam, 'Stylo vert');
  assert.deepEqual(examStudents(exam, cls).map((s) => s.lastName), ['A', 'B', 'Stylo vert']);
  assert.equal(nextUnnamedCode(exam, 'Sans nom'), 'Sans nom 2');
  assert.equal(examProgress(exam, cls, 20).total, 3);
  exam.results[u.id] = { marks: { [g.categories[0].rows[0].id]: 5 }, comments: {} };
  assert.ok(hasWork(exam.results[u.id]));
  assert.ok(!hasWork({ marks: {}, comments: {}, comment: '<p></p>', feedback: { strengths: [''] } }));
  assert.ok(assignUnnamed(exam, u.id, 'a'));
  assert.equal(exam.results.a.marks[g.categories[0].rows[0].id], 5);
  assert.equal(exam.results[u.id], undefined);
  assert.equal(examStudents(exam, cls).length, 2);
  const v = addUnnamed(exam, '');
  exam.results[v.id] = { marks: {} };
  removeUnnamed(exam, v.id);
  assert.equal(exam.results[v.id], undefined);
  assert.equal(examStudents(exam, cls).length, 2);
});

import { addMarker, shownMarkers } from '../src/lib/markers.js';

test('highlighters: a free colour each time, printed with the colour name', () => {
  const g = newGrid({ name: 'x', type: 'competences', presetId: '5e' });
  assert.deepEqual(g.markers, []);
  addMarker(g).label = 'Orthographe';
  addMarker(g);
  assert.deepEqual(g.markers.map((m) => m.color), ['yellow', 'green']);
  assert.equal(shownMarkers(g).length, 1);
  const html = renderGridBlock({ grid: g, student: { lastName: 'A', firstName: 'a' }, result: { marks: {} }, lang: 'fr', blank: true });
  assert.match(html, /<div class="markers"><span class="c-label">Surligneurs :<\/span><span class="mk"><i style="background:#fde047"><\/i><b>Jaune<\/b> : Orthographe<\/span><\/div>/);
  assert.doesNotMatch(renderGridBlock({ grid: newGrid({ name: 'y', type: 'competences', presetId: '5e' }), student: {}, result: {}, lang: 'fr', blank: true }), /class="markers"/);
});
