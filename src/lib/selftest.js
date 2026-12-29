// Development self test: seeds demo data, takes screenshots and exports PDFs.
// Runs only when the app is started with AUTOGRID_SELFTEST=<folder>.
import { nextTick } from 'vue';
import { store, navigate } from './store.js';
import { newGrid, newRow, newCriterion, newClass, newStudent, newExam, emptyResult, sortStudents, duplicateGrid, cloneDeep } from './model.js';
import { setCellPoints, enableCritCategories } from './bareme.js';
import { exportExamPdf, exportBlankGrid } from './exporter.js';
import { summaryColumns } from './printSummary.js';
import { scoreStudent } from './scoring.js';
import { fillRandomly, roleMap, examScore as examScoreOf, mergeRoleGrids } from './groups.js';

const FAKE = [
  ['ARNAUD', 'Lina'], ['BENALI', 'Yanis'], ['COSTA', 'Inès'], ['DIALLO', 'Moussa'], ['DUBOIS LAMBERT', 'Chloé'],
  ['FERREIRA', 'Hugo'], ['GARCIA', 'Nora'], ['HAMIDI', 'Rayan'], ['KONATÉ', 'Awa'], ['LEROY', 'Tom'],
  ['MARTIN', 'Jade'], ['NGUYEN', 'Léo'], ['PETIT', 'Sarah'], ['ROUSSEL', 'Adam'], ['TRAORÉ', 'Fatou'],
  ['VIDAL', 'Emma'],
];

function seed() {
  const comp = newGrid({
    name: 'Expression orale en interaction 5e',
    type: 'competences',
    presetId: '5e',
    categoryNames: ['Grammaire', 'Lexique', 'Prononciation'],
  });
  const content = [
    [['A1', 'Utilise quelques structures mémorisées (I like, I have got).'], ['A2', 'Utilise le présent simple et le présent en be+ing.'], ['A2+', 'Relie ses idées avec and, but, because.']],
    [['A1', 'Utilise des mots isolés vus en classe.'], ['A2', 'Vocabulaire de la séquence : routine, loisirs.']],
    [['A1', 'Prononce des mots familiers de façon compréhensible.'], ['A2', 'Intonation correcte dans les questions.']],
  ];
  comp.categories.forEach((cat, i) => {
    cat.rows = content[i].map(([lvl, d]) => newRow(lvl, d));
  });
  comp.categories[0].importance = 1;
  comp.categoryComments = true;

  const plain = newGrid({ name: 'Compréhension de l\'écrit 3e', type: 'competences', presetId: '3e' });
  ['Repère des informations simples.', 'Comprend l\'essentiel d\'un texte court.', 'Comprend les points principaux.', 'Comprend le point de vue de l\'auteur.'].forEach((d, i) => {
    plain.categories[0].rows[i].descriptor = d;
  });

  const pal = newGrid({ name: 'Débat : street art au collège', type: 'paliers', presetId: '3e' });
  pal.criteria = [
    newCriterion('Réalisation de la tâche', 2),
    newCriterion('Cohérence'),
    Object.assign(newCriterion('Grammaire'), { group: 'Langue' }),
    Object.assign(newCriterion('Lexique', -1), { group: 'Langue' }),
    Object.assign(newCriterion('Prononciation', -1), { group: 'Langue' }),
  ];
  pal.cellOverride = true;
  const [b1, a2p, a2, a1p] = pal.levels.map((l) => l.id);
  const texts = {
    0: ['Défend son point de vue avec des arguments préparés et réagit à ceux des autres.', 'Utilise ses arguments, parfois sans lien avec ce qui précède.', 'Reprend des arguments de la leçon et propose des réponses courtes.', 'Identifie quelques mots du sujet, répond par des mots isolés.'],
    1: ['Respecte les tours de parole et adapte son registre.', 'Maîtrise les règles du débat, coupe parfois la parole.', 'Participe quand on le sollicite.', 'Participe très peu.'],
    2: ['Bon contrôle grammatical, erreurs rares.', 'Ensemble clair malgré des erreurs.', 'Structures simples correctes.', 'Structures mémorisées, erreurs fréquentes.'],
    3: ['Varié et pertinent.', 'Précis sur les sujets étudiés.', 'Suffisant, lié au chapitre.', 'Pauvre.'],
    4: ['Clairement intelligible.', 'Globalement correcte.', 'Claire mais accent marqué.', 'Difficile à comprendre.'],
  };
  pal.criteria.forEach((c, ci) => {
    pal.levels.forEach((l, li) => {
      if (!pal.cells[l.id]) pal.cells[l.id] = {};
      pal.cells[l.id][c.id] = { descriptor: texts[ci][li], ratio: null, pinned: false };
    });
  });
  setCellPoints(pal, a2p, pal.criteria[0].id, 5);

  const c3 = newClass('3e B', FAKE.slice(0, 10).map(([l, f]) => newStudent(l, f)));
  const c5 = newClass('5e A', FAKE.slice(6).map(([l, f]) => newStudent(l, f)));

  const e5 = newExam({ name: 'My daily routine', date: '2026-10-12', classId: c5.id, grid: comp });
  const codes = ['6', '5', '4', '3', '2', '1', 'R', '5', '6', '4'];
  const items = e5.grid.categories.flatMap((c) => c.rows);
  c5.students.forEach((s, si) => {
    if (si === c5.students.length - 1) return; // one student left to grade
    const r = emptyResult();
    items.forEach((it, ii) => {
      r.marks[it.id] = codes[(si + ii) % codes.length];
    });
    if (si === 2) items.forEach((it) => (r.marks[it.id] = 'A'));
    if (si === 0) {
      r.comment = 'Très bonne participation, continue à enrichir ton vocabulaire.';
      r.comments[e5.grid.categories[1].id] = 'Revoir les mots de la routine.';
    }
    e5.results[s.id] = r;
  });

  const e3 = newExam({ name: 'Banksy debate', date: '2026-10-16', classId: c3.id, grid: pal });
  const lv = e3.grid.levels.map((l) => l.id);
  c3.students.forEach((s, si) => {
    if (si > 6) return;
    const r = emptyResult();
    e3.grid.criteria.forEach((c, ci) => {
      r.marks[c.id] = lv[(si + ci) % lv.length];
    });
    if (si === 3) r.marks[e3.grid.criteria[4].id] = 'D';
    e3.results[s.id] = r;
  });
  // First student: one level partly reached, a bonus and a penalty.
  const first3 = sortStudents(c3.students)[0];
  if (!e3.results[first3.id]) {
    e3.results[first3.id] = emptyResult();
    e3.grid.criteria.forEach((c) => (e3.results[first3.id].marks[c.id] = lv[1]));
  }
  e3.results[first3.id].partial = { [e3.grid.criteria[1].id]: true };
  // Oral production written down and highlighted, formatted comment.
  e3.grid.studentContent = true;
  e3.grid.contentMode = 'oral';
  e3.results[first3.id].content =
    '<p>Hello, my name is Lina. Yesterday I <mark data-hl="spelling"><mark data-hl="grammar">goed</mark></mark> to the <mark data-hl="spelling">museom</mark> to see a work by Banksy.</p><p>Banksy is <span class="miss" data-miss="grammar">&nbsp;&nbsp;</span> <mark data-hl="pronunciation">famous</mark> street artist. <mark data-hl="coherence">He was born in 2020</mark> and he paints <strong>walls</strong>. <mark data-hl="awkward">In my opinion, I think that</mark> he is a genius.</p>';
  e3.results[first3.id].comment = '<p>Vu en entretien le 18/10.</p>';
  e3.grid.markers = [
    { id: 'mk1', color: 'yellow', label: 'Orthographe' },
    { id: 'mk2', color: 'green', label: 'Bonne idée' },
    { id: 'mk3', color: 'pink', label: 'À reformuler' },
    { id: 'mk4', color: 'blue', label: '' },
  ];
  e3.results[first3.id].feedback = {
    strengths: ['Arguments clairs et bien organisés', 'Bonne interaction avec le groupe'],
    toWork: ['Revoir le prétérit (go → went)'],
    advice: ['Relis-toi à voix haute avant de parler'],
  };
  // Lines of other students, suggested while typing.
  for (const s of sortStudents(c3.students).slice(2, 6)) {
    if (!e3.results[s.id]) continue;
    e3.results[s.id].feedback = { strengths: ['Arguments clairs et bien organisés'], toWork: ['Revoir le prétérit (go → went)', 'Prononciation des -ed'], advice: [] };
  }
  // Second student: off topic, 0 whatever the levels.
  const second3 = sortStudents(c3.students)[1];
  if (!e3.results[second3.id]) e3.results[second3.id] = emptyResult();
  e3.results[second3.id].offTopic = true;
  e3.results[first3.id].adjustments = [
    { id: 'adj1', reason: 'Participation très active', points: 1 },
    { id: 'adj2', reason: 'Oubli du support', points: -0.5 },
  ];

  const gw = newGrid({ name: 'Interview du monstre', type: 'competences', presetId: 'empty', roleNames: ['Intervieweur', 'Monstre'], roleGrids: true });
  gw.categories[0].rows = [
    ['A1', 'Poser une question fermée'],
    ['A1', 'Poser une question ouverte'],
    ['A2', "S'exprimer de manière globalement compréhensible"],
    ['A2', 'Noter les réponses clairement'],
    ['B1', 'Clarifier les questions qui bloquent ou poser des questions qui sortent des modèles'],
  ].map(([l, d]) => newRow(l, d));
  gw.categories[1].rows = [
    ['A1', 'Se décrire simplement'],
    ['A1', 'Formuler des phrases simples et montrer une compréhension des questions de base'],
    ['A2', 'Utiliser la négation ou parler de ses défauts clairement'],
    ['A2', "S'exprimer de manière globalement compréhensible"],
    ['B1', 'Inventer une réponse absente de ma description'],
  ].map(([l, d]) => newRow(l, d));
  const eg = newExam({ name: 'Monster interview', date: '2026-11-02', classId: c3.id, grid: gw });
  let seedN = 7;
  fillRandomly(eg, c3.students.map((s) => s.id), () => ((seedN = (seedN * 16807) % 2147483647) / 2147483647));
  const gmap = roleMap(eg);
  const gcodes = ['6', '5', '4', '3', '5', '6', '2'];
  c3.students.slice(0, 6).forEach((s, si) => {
    const role = eg.grid.categories.find((c) => c.id === gmap[s.id].roleId);
    const r = emptyResult();
    role.rows.forEach((row, ri) => (r.marks[row.id] = gcodes[(si + ri) % gcodes.length]));
    eg.results[s.id] = r;
  });

  const duo = newGrid({ name: 'Dialogue en binôme', type: 'competences', presetId: '5e', groupWork: true, groupSize: 2, categoryNames: ['Interaction', 'Langue'] });
  duo.categories[0].rows = [['A1', 'Pose et répond à des questions simples'], ['A2', 'Relance la conversation']].map(([l, d]) => newRow(l, d));
  duo.categories[1].rows = [['A1', 'Prononciation compréhensible'], ['A2', 'Utilise le vocabulaire de la séquence']].map(([l, d]) => newRow(l, d));
  const ed = newExam({ name: 'Shopping dialogue', date: '2026-11-04', classId: c5.id, grid: duo });
  let seedD = 3;
  fillRandomly(ed, c5.students.map((s) => s.id), () => ((seedD = (seedD * 16807) % 2147483647) / 2147483647));
  const drows = ed.grid.categories.flatMap((c) => c.rows);
  c5.students.slice(0, 4).forEach((s, si) => {
    const r = emptyResult();
    drows.forEach((row, ri) => (r.marks[row.id] = ['6', '4', '5', '3'][(si + ri) % 4]));
    ed.results[s.id] = r;
  });

  // One grid per role, with the same rows in both roles.
  const fr = newGrid({ name: 'Friend reunion', type: 'competences', presetId: 'empty', roleNames: ['Rôle 1', 'Rôle 2'], roleGrids: true });
  const frRows = [['A2', 'Se présenter'], ['B1', "Qualité de l'oral"], ['B1', 'Interagir']];
  for (const c of fr.categories) c.rows = frRows.map(([l, dd]) => newRow(l, dd));
  for (const c of fr.categories) c.rows[1].inSummary = true;
  const er = newExam({ name: 'Friend reunion', date: '2026-11-11', classId: c3.id, grid: fr });
  let seedR = 11;
  fillRandomly(er, c3.students.map((s) => s.id), () => ((seedR = (seedR * 16807) % 2147483647) / 2147483647));
  const rmap = roleMap(er);
  c3.students.slice(0, 8).forEach((s, si) => {
    const role = er.grid.categories.find((c) => c.id === rmap[s.id].roleId);
    const r = emptyResult();
    role.rows.forEach((row, ri) => (r.marks[row.id] = ['6', '5', '3', '4', '2'][(si + ri) % 5]));
    er.results[s.id] = r;
  });
  // Same grid for every role from the start.
  const sr = newGrid({ name: 'Débat à deux voix', type: 'competences', presetId: '3e', roleNames: ['Pour', 'Contre'], categoryNames: ['Langue', 'Interaction'] });

  comp.themes = ['Heroes'];
  // Language activities: on the templates, after the assessments were made.
  comp.activities = ['EOI'];
  pal.activities = ['EO', 'EOI'];
  pal.themes = ['Street art', 'Heroes'];
  gw.themes = ['Monsters'];
  store.data.grids.push(comp, plain, pal, gw, duo, sr);
  store.data.exams.push(eg, ed, er);
  store.data.classes.push(c3, c5);
  store.data.exams.push(e5, e3);

  // Level grid with categories: Tâche and Langue (weight +2), same marks as e3.
  const palc = duplicateGrid(pal, ' (catégories)');
  enableCritCategories(palc, (n) => `Catégorie ${n}`);
  palc.critCategories[0].name = 'Tâche';
  palc.critCategories[1].importance = 2;
  const ec = newExam({ name: 'Banksy debate (catégories)', date: '2026-10-17', classId: c3.id, grid: palc });
  const critIds = ec.grid.criteria.map((c) => c.id);
  const lvIds = ec.grid.levels.map((l) => l.id);
  for (const [sid, r] of Object.entries(e3.results)) {
    const copy = cloneDeep(r);
    copy.marks = {};
    copy.partial = {};
    e3.grid.criteria.forEach((c, i) => {
      const m = r.marks[c.id];
      const li = e3.grid.levels.findIndex((l) => l.id === m);
      if (m) copy.marks[critIds[i]] = li === -1 ? m : lvIds[li];
      if (r.partial?.[c.id]) copy.partial[critIds[i]] = true;
    });
    ec.results[sid] = copy;
  }
  store.data.grids.push(palc);
  store.data.exams.push(ec);

  // Synthetic skills grid: four categories, one level each.
  const syn = newGrid({ name: 'Bilan de séquence : Heroes', type: 'competences', presetId: '5e', synthetic: true, categoryNames: ['Compréhension orale', 'Expression orale en continu', 'Compréhension écrite', 'Expression écrite'] });
  syn.categories[0].rows[0].descriptor = 'Comprendre les points essentiels d’un message oral court sur un héros.';
  syn.categories[1].rows[0].descriptor = 'Présenter son héros en quelques phrases simples.';
  syn.categories[1].importance = 2;
  syn.activities = ['CO', 'CE', 'EO', 'EE'];
  const es = newExam({ name: 'Bilan Heroes', date: '2026-12-01', classId: c5.id, grid: syn });
  sortStudents(c5.students).slice(0, 5).forEach((s, si) => {
    const r = emptyResult();
    es.grid.categories.forEach((c, ci) => (r.marks[c.rows[0].id] = ['6', '4', '5', '3', '2', 'A'][(si + ci) % 6]));
    if (si === 0) r.comments[es.grid.categories[0].rows[0].id] = 'Très bonne compréhension du document.';
    es.results[s.id] = r;
  });
  store.data.grids.push(syn);
  store.data.exams.push(es);
  return { comp, plain, pal, gw, duo, sr, c3, c5, e5, e3, eg, ed, er, palc, ec, syn, es };
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function shot(name) {
  await nextTick();
  await wait(500);
  await window.api.selftestScreenshot(name);
}

export async function runSelftest(info) {
  // Confirmations are answered yes and recorded.
  const confirms = [];
  window.confirm = (msg) => {
    confirms.push(String(msg));
    return true;
  };
  const dir = info.dir;
  const raw = seed();
  // Work through the reactive store so edits made by the test refresh the screen.
  const byId = (list, id) => list.find((x) => x.id === id);
  const d = {
    comp: byId(store.data.grids, raw.comp.id),
    plain: byId(store.data.grids, raw.plain.id),
    pal: byId(store.data.grids, raw.pal.id),
    c3: byId(store.data.classes, raw.c3.id),
    c5: byId(store.data.classes, raw.c5.id),
    e5: byId(store.data.exams, raw.e5.id),
    e3: byId(store.data.exams, raw.e3.id),
    palc: byId(store.data.grids, raw.palc.id),
    syn: byId(store.data.grids, raw.syn.id),
    es: byId(store.data.exams, raw.es.id),
    ec: byId(store.data.exams, raw.ec.id),
    eg: byId(store.data.exams, raw.eg.id),
    ed: byId(store.data.exams, raw.ed.id),
    duo: byId(store.data.grids, raw.duo.id),
    gw: byId(store.data.grids, raw.gw.id),
    sr: byId(store.data.grids, raw.sr.id),
    er: byId(store.data.exams, raw.er.id),
  };
  navigate('exams');
  await wait(150);
  {
    // Pronote: entered for the first card, the card does not open.
    const routeBefore = store.route.name;
    const btn = document.querySelector('.ecard .pronote');
    btn?.click();
    await wait(120);
    const card = btn?.closest('.ecard');
    const name = card?.querySelector('.ec-name')?.textContent.trim();
    const exam = store.data.exams.find((e) => (e.name || '') === name);
    await window.api.selftestLog('pronote', { name, pronoteAt: exam?.pronoteAt || null, label: btn?.textContent.trim(), stayed: store.route.name === routeBefore });
  }
  await shot('01-exams');
  store.data.settings.examsGroupBy = 'theme';
  await shot('01b-exams-by-theme');
  store.data.settings.examsGroupBy = 'level';
  await shot('01c-exams-by-level');
  store.data.settings.examsGroupBy = 'class';
  await shot('01d-exams-by-class');
  // Terms: an old assessment, archived.
  d.ed.date = '2026-06-20';
  d.ed.archived = true;
  store.data.settings.examsGroupBy = 'term';
  await shot('01e-exams-by-term');
  store.data.settings.examFilters.archived = true;
  await shot('01e2-exams-by-term-archived');
  store.data.settings.examFilters.archived = false;
  store.data.settings.examsView = 'table';
  await shot('01f-exams-table');
  store.data.settings.examsView = 'list';
  store.data.settings.examsGroupBy = 'class';
  store.data.settings.examFilters.classes = [d.c3.id];
  store.data.settings.examFilters.statuses = ['progress'];
  await shot('01g-exams-filtered');
  document.querySelectorAll('.filters .fbtn')[0]?.click();
  await wait(150);
  await shot('01g2-filter-menu');
  document.querySelectorAll('.filters .fbtn')[0]?.click();
  Object.assign(store.data.settings.examFilters, { classes: [], statuses: [] });
  await window.api.selftestLog('organize', { visible: document.querySelectorAll('.ecard').length, archived: store.data.exams.filter((e) => e.archived).length });
  // New assessment for two classes.
  document.querySelector('.page-head .btn.primary')?.click();
  await wait(200);
  document.querySelectorAll('.class-pick .cpick')[1]?.click();
  const nameInput = document.querySelector('.modal input.input');
  if (nameInput) {
    nameInput.value = '2040 Reunion';
    nameInput.dispatchEvent(new Event('input'));
  }
  await wait(150);
  await shot('01h-new-multi');
  const examsBefore = store.data.exams.length;
  document.querySelector('.modal-foot .btn.primary, .modal .btn.primary')?.click();
  await wait(200);
  await window.api.selftestLog('multiCreate', { created: store.data.exams.length - examsBefore, names: store.data.exams.slice(examsBefore).map((e) => e.name) });
  store.data.exams.splice(examsBefore);
  store.data.settings.examsGroupBy = 'date';
  navigate('exam', d.e5.id, { tab: 'grading' });
  await shot('02-grading-competences');
  // Keyboard grading on the last (ungraded) student.
  const last = d.c5.students[d.c5.students.length - 1];
  store.route = { ...store.route, studentId: last.id };
  navigate('exams');
  await wait(100);
  navigate('exam', d.e5.id, { tab: 'grading', studentId: last.id });
  await wait(300);
  const press = (key) => window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  for (const k of ['6', '5', '4', '3', 'r', 'ArrowUp', 'd', '2']) {
    press(k);
    await wait(60);
  }
  const before = JSON.parse(JSON.stringify(d.e5.results[last.id] || null));
  await shot('02b-keyboard');
  press('ArrowLeft');
  await wait(200);
  await window.api.selftestLog('keyboard', { marks: before, route: store.route.studentId === last.id ? 'same' : 'moved' });
  {
    // Search a student: Ctrl+F, type, arrows, Enter.
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, bubbles: true, cancelable: true }));
    await wait(80);
    const box = document.querySelector('.rsearch input');
    const focused = document.activeElement === box;
    const target = d.c5.students[2];
    box.value = target.firstName.slice(0, 3).toLowerCase();
    box.dispatchEvent(new Event('input', { bubbles: true }));
    await wait(150);
    const listed = [...document.querySelectorAll('.roster-item .rname')].map((x) => x.textContent.trim());
    await shot('02c-search-student');
    box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    await wait(200);
    const opened = document.querySelector('.roster-item.on .rname')?.textContent.trim();
    const after = document.querySelectorAll('.roster-item').length;
    await window.api.selftestLog('searchStudent', { focused, typed: target.firstName.slice(0, 3).toLowerCase(), listed, opened, after, query: box.value });
  }
  {
    // Copy without a name: add under a code name, grade, give to a student.
    document.querySelector('.roster-add')?.click();
    await wait(150);
    const input = document.querySelector('.modal-body input');
    const proposed = input?.value;
    input.value = 'Stylo vert';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await wait(200);
    const u = (d.e5.unnamed || [])[0];
    const row = d.e5.grid.categories[0].rows[0];
    d.e5.results[u.id] = { marks: { [row.id]: 4 }, comments: {}, comment: '', partial: {}, adjustments: [] };
    await wait(150);
    await shot('02d-unnamed-copy');
    const target = sortStudents(d.c5.students).find((s) => !d.e5.results[s.id]) || sortStudents(d.c5.students)[0];
    const sel = document.querySelector('.ub-assign');
    sel.value = target.id;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    await wait(250);
    await window.api.selftestLog('unnamed', {
      proposed,
      code: u.code,
      targetMark: d.e5.results[target.id]?.marks?.[row.id],
      left: (d.e5.unnamed || []).length,
      opened: document.querySelector('.roster-item.on .rname')?.textContent.trim(),
      target: `${target.lastName} ${target.firstName}`,
    });
  }
  navigate('exam', d.e3.id, { tab: 'grading' });
  await shot('03-grading-paliers');
  // P: partly reached on the focused criterion, then back.
  const firstId = sortStudents(d.c3.students)[0].id;
  const crit0 = d.e3.grid.criteria[0].id;
  press('p');
  await wait(150);
  await shot('03b-grading-paliers-partial');
  document.querySelector('.adjustments')?.scrollIntoView({ block: 'center' });
  await shot('03c-grading-adjustments');
  // Bonus above the maximum: one warning when crossing 20, then allowed.
  const adjBefore = JSON.parse(JSON.stringify(d.e3.results[firstId].adjustments || []));
  const confirmsBefore = confirms.length;
  for (let i = 0; i < 7; i++) {
    document.querySelector('.adjustments .adj-add .btn')?.click();
    await wait(60);
  }
  await wait(150);
  document.querySelector('.score-box')?.scrollIntoView({ block: 'center' });
  await shot('03g-over-max');
  await window.api.selftestLog('overMax', { warnings: confirms.slice(confirmsBefore), score: scoreStudent(d.e3.grid, d.e3.results[firstId]).score });
  d.e3.results[firstId].adjustments = adjBefore;
  document.querySelector('.student-content')?.scrollIntoView({ block: 'start' });
  await wait(150);
  await shot('03f-grading-content');
  // Overlap: "museom" is spelling, add grammar on top with the toolbar.
  const area = document.querySelector('.student-content .rt-area');
  const walker = area ? document.createTreeWalker(area, NodeFilter.SHOW_TEXT) : null;
  let node = walker?.nextNode();
  while (node && !node.textContent.includes('museom')) node = walker.nextNode();
  if (node) {
    area.focus();
    const i = node.textContent.indexOf('museom');
    const range = document.createRange();
    range.setStart(node, i);
    range.setEnd(node, i + 6);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    document.dispatchEvent(new Event('selectionchange'));
    await wait(150);
    document.querySelectorAll('.student-content .rt-hl')[1]?.click();
    await wait(150);
  }
  await shot('03f2-grading-content-overlap');
  document.querySelector('.student-feedback')?.scrollIntoView({ block: 'start' });
  await wait(120);
  // Enter adds a line under the current one.
  const firstAdvice = document.querySelector('.student-feedback [data-fb="advice-0"]');
  firstAdvice?.focus();
  firstAdvice?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  await wait(150);
  // Suggestions from the other students while typing.
  document.querySelectorAll('.student-feedback .fb-add')[1]?.click();
  await wait(150);
  const tw = document.querySelector('.student-feedback [data-fb="toWork-1"]');
  if (tw) {
    tw.value = 'pro';
    tw.dispatchEvent(new Event('input', { bubbles: true }));
  }
  await wait(150);
  await shot('03f3-grading-feedback');
  {
    // Missing word from the toolbar: after "Yesterday", kind spelling/lexicon.
    const area = document.querySelector('.student-content .ProseMirror');
    const ed = area?.editor;
    const missBtn = document.querySelector('.student-content .rt-miss-btn');
    missBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await wait(120);
    const kinds = [...document.querySelectorAll('.student-content .rt-miss-row .rt-hl')].map((b) => b.textContent.trim());
    document.querySelector('.student-content')?.scrollIntoView({ block: 'start' });
    await wait(120);
    await shot('03f4a-missing-kinds');
    if (ed) ed.commands.setTextSelection(ed.state.doc.textContent.indexOf('Yesterday') + 'Yesterday'.length + 2);
    document.querySelector('.student-content .rt-miss-row .rt-hl')?.click();
    await wait(150);
    document.querySelector('.student-content')?.scrollIntoView({ block: 'start' });
    await wait(120);
    await shot('03f4-grading-missing');
    await window.api.selftestLog('missing', { kinds, content: d.e3.results[firstId].content });
  }
  const menuItems = [...document.querySelectorAll('.student-feedback .fb-opt')].map((x) => x.textContent);
  tw?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
  await wait(50);
  tw?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  await wait(150);
  await window.api.selftestLog('feedbackSuggest', { menuItems, toWork: [...(d.e3.results[firstId].feedback?.toWork || [])] });
  await window.api.selftestLog('feedback', { advice: [...(d.e3.results[firstId].feedback?.advice || [])], focused: document.activeElement?.dataset?.fb });
  await window.api.selftestLog('overlap', { content: d.e3.results[firstId].content });
  // A click anywhere in a field writes in it, not only on its first line.
  const areaHeight = document.querySelector('.student-content .rt-area')?.getBoundingClientRect().height;
  document.activeElement?.blur();
  document.querySelector('.student-comment .rt-body')?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
  await wait(120);
  await window.api.selftestLog('editorClick', {
    areaHeight,
    focused: !!document.activeElement?.classList?.contains('ProseMirror'),
    inComment: !!document.activeElement?.closest?.('.student-comment'),
  });
  document.activeElement?.blur();
  const partialOn = !!d.e3.results[firstId]?.partial?.[crit0];
  press('p');
  await wait(100);
  await window.api.selftestLog('partial', { partialOn, partialOff: !d.e3.results[firstId]?.partial?.[crit0], score: scoreStudent(d.e3.grid, d.e3.results[firstId]) });
  navigate('exam', d.eg.id, { tab: 'groups' });
  await shot('10-groups');
  // Drag and drop: a student already placed joins a new group, then that group moves to position 2.
  const drag = async (src, dst) => {
    const dt = new DataTransfer();
    src.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt }));
    await nextTick();
    dst.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }));
    dst.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
    src.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: dt }));
    await wait(120);
  };
  document.querySelector('.g-top .btn')?.click();
  await wait(150);
  const interId = d.eg.grid.categories[0].id;
  const inter = d.c3.students.find((st) => roleMap(d.eg)[st.id]?.roleId === interId);
  const poolChip = [...document.querySelectorAll('.pool .chip.placed')].find((el) => el.textContent.includes(inter.lastName));
  const cards = document.querySelectorAll('.g-card');
  const lastCard = cards[cards.length - 1];
  await drag(poolChip, lastCard.querySelectorAll('.drop')[0]);
  const monstre = d.c3.students.find((st) => roleMap(d.eg)[st.id]?.roleId !== interId && roleMap(d.eg)[st.id]);
  const poolChip2 = [...document.querySelectorAll('.pool .chip.placed')].find((el) => el.textContent.includes(monstre.lastName));
  await drag(poolChip2, document.querySelectorAll('.g-card')[cards.length - 1].querySelectorAll('.drop')[0]);
  const lastHeader = document.querySelectorAll('.g-card')[cards.length - 1].querySelector('header');
  await drag(lastHeader, document.querySelectorAll('.g-card')[1]);
  await shot('10b-groups-dragged');
  await window.api.selftestLog('dnd', {
    groups: d.eg.groups.map((g) => Object.fromEntries(Object.entries(g.slots).map(([r, ids]) => [r === interId ? 'inter' : 'monstre', ids.map((id) => d.c3.students.find((st) => st.id === id)?.firstName || null)]))),
    interName: inter.firstName,
    monstreName: monstre.firstName,
    toasts: store.toasts.map((x) => x.message),
  });
  store.toasts.splice(0);
  navigate('exam', d.eg.id, { tab: 'grading' });
  await shot('11-group-grading');
  {
    const box = document.querySelector('.rsearch input');
    box.value = 'kon';
    box.dispatchEvent(new Event('input', { bubbles: true }));
    await wait(150);
    const groupsShown = [...document.querySelectorAll('.g-item .g-name')].map((x) => x.textContent.trim());
    await shot('11e-group-search');
    box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    await wait(300);
    const focusedSheet = document.querySelector('.gsheet.focused .gs-name')?.textContent.trim();
    const group = document.querySelector('.gs-head .g-title')?.textContent.trim();
    await window.api.selftestLog('searchGroup', { groupsShown, focusedSheet, group });
    // Back to the first group for the next steps.
    document.querySelector('.g-item')?.click();
    await wait(200);
  }
  {
    const fbIn = document.querySelector('.gsheet-feedback [data-fb="strengths-0"]');
    if (fbIn) {
      fbIn.value = 'Questions variées et bien posées';
      fbIn.dispatchEvent(new Event('input', { bubbles: true }));
      fbIn.blur();
    }
    await wait(200);
    fbIn?.scrollIntoView({ block: 'center' });
    await wait(150);
    await shot('11d-group-feedback');
  }
  // Bonus on the first sheet, typed reason.
  document.querySelector('.gsheet-adj .adj-add .btn')?.click();
  await wait(150);
  const reason = document.querySelector('.gsheet-adj .adj-reason');
  if (reason) {
    reason.value = 'Aide un camarade';
    reason.dispatchEvent(new Event('input'));
  }
  document.querySelector('.gsheet-adj .adj-step button:last-child')?.click();
  await wait(100);
  document.querySelector('.gsheet-adj')?.scrollIntoView({ block: 'center' });
  await shot('11c-group-adjust');
  d.eg.sheetsVisible = 1;
  await shot('11b-group-grading-one');
  d.eg.sheetsVisible = 2;
  navigate('grid', d.gw.id);
  await shot('12-grid-roles');
  navigate('grid', d.sr.id);
  await shot('12b-grid-shared-roles');
  navigate('exam', d.ed.id, { tab: 'grading' });
  await shot('13-group-noroles');
  navigate('exam', d.ed.id, { tab: 'groups' });
  await shot('13b-groups-noroles');
  navigate('grid', d.duo.id);
  await shot('13c-grid-noroles');
  await window.api.selftestLog('duo', d.c5.students.map((s) => ({ name: s.firstName, ...examScoreOf(d.ed, s.id) })));
  navigate('grid', d.comp.id);
  d.comp.categories[0].rows[0].inSummary = true;
  {
    // Highlighters: add two lines from the editor.
    await wait(250);
    document.querySelector('.mk-add')?.click();
    await wait(100);
    const inp = document.querySelector('.mk-label');
    if (inp) {
      inp.value = 'Orthographe';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    }
    await wait(100);
    const inputs = document.querySelectorAll('.mk-label');
    const focusedNew = document.activeElement === inputs[1];
    if (inputs[1]) {
      inputs[1].value = 'Bonne idée';
      inputs[1].dispatchEvent(new Event('input', { bubbles: true }));
    }
    await wait(100);
    const g = d.comp;
    await window.api.selftestLog('markers', { markers: JSON.parse(JSON.stringify(g?.markers || [])), focusedNew });
  }
  await shot('04-grid-competences');
  document.querySelector('.cat-tab:nth-child(2)')?.click();
  await shot('04b-grid-second-tab');
  navigate('grid', d.plain.id);
  await shot('04c-grid-no-categories');
  d.plain.categories[0].rows.push(...['A2', 'B1', 'B1', 'A2+'].map((l) => newRow(l)));
  d.plain.target = 10;
  await shot('04d-grid-warnings');
  d.plain.categories[0].rows.splice(4);
  d.plain.target = 20;
  navigate('grid', d.pal.id);
  await shot('05-grid-paliers');
  document.querySelector('.main').scrollTop = 640;
  await shot('05b-grid-paliers-cells');
  navigate('grid', d.syn.id);
  await shot('05e-grid-synthetic');
  navigate('exam', d.es.id, { tab: 'grading' });
  await shot('03e-grading-synthetic');
  const idsS = sortStudents(d.c5.students).map((s) => s.id);
  await exportExamPdf(d.es, d.c5, { studentIds: idsS, layout: 'packed', color: true, orientation: 'portrait', outputPath: `${dir}/syn-packed.pdf` });
  await exportExamPdf(d.es, d.c5, { studentIds: idsS, layout: 'summary', color: true, orientation: 'portrait', outputPath: `${dir}/syn-summary.pdf` });
  navigate('grid', d.palc.id);
  await shot('05c-grid-paliers-categories');
  document.querySelector('.main').scrollTop = 900;
  await shot('05d-grid-paliers-categories-cells');
  navigate('exam', d.ec.id, { tab: 'grading' });
  await shot('03d-grading-paliers-categories');
  const idsC = sortStudents(d.c3.students).map((s) => s.id);
  await exportExamPdf(d.ec, d.c3, { studentIds: idsC, layout: 'perPage', color: true, orientation: 'landscape', outputPath: `${dir}/palc-perpage.pdf` });
  await window.api.selftestLog('palCategories', { names: d.palc.critCategories.map((c) => c.name), scores: idsC.map((id) => scoreStudent(d.ec.grid, d.ec.results[id]).score) });
  navigate('exam', d.e5.id, { tab: 'export' });
  await shot('06-export');
  // Relevé global: tick skills to show on their own.
  store.data.settings.export.layout = 'summary';
  d.e5.grid.categories[0].rows[1].inSummary = true;
  d.e5.grid.categories[1].rows[0].inSummary = true;
  d.e5.grid.categories[2].rows[0].inSummary = true;
  await shot('06b-export-summary-rows');
  store.data.settings.export.layout = 'perPage';
  navigate('classes');
  await shot('07-classes');
  navigate('class', d.c3.id);
  await shot('07b-class-level');
  navigate('classes');
  navigate('grids');
  await shot('08-grids');
  document.querySelector('.page-head .btn.primary')?.click();
  await wait(200);
  // Group work: yes, with roles: yes.
  // Buttons: format (2), group work (2), roles (2).
  document.querySelectorAll('.modal .segmented button')[3]?.click();
  await wait(100);
  document.querySelectorAll('.modal .segmented button')[5]?.click();
  await wait(100);
  const draft = document.querySelector('.modal .draft input');
  for (const n of ['Intervieweur', 'Monstre']) {
    draft.value = n;
    draft.dispatchEvent(new Event('input'));
    draft.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await wait(60);
  }
  await shot('08b-new-grid');
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  await wait(100);

  const ids5 = d.c5.students.map((s) => s.id);
  const ids3 = d.c3.students.map((s) => s.id);
  await exportExamPdf(d.e5, d.c5, { studentIds: ids5, layout: 'perPage', color: true, orientation: 'portrait', outputPath: `${dir}/comp-perpage-color.pdf` });
  await exportExamPdf(d.e5, d.c5, { studentIds: ids5, layout: 'packed', color: true, orientation: 'portrait', outputPath: `${dir}/comp-packed-color.pdf` });
  await exportExamPdf(d.e5, d.c5, { studentIds: ids5, layout: 'packed', color: false, orientation: 'portrait', outputPath: `${dir}/comp-packed-bw.pdf` });
  await exportExamPdf(d.e5, d.c5, { studentIds: ids5.slice(0, 3), layout: 'perStudent', color: true, orientation: 'portrait', outputDir: dir });
  await exportExamPdf(d.e3, d.c3, { studentIds: ids3, layout: 'perPage', color: true, orientation: 'landscape', outputPath: `${dir}/pal-perpage-landscape.pdf` });
  await exportExamPdf(d.e3, d.c3, { studentIds: ids3, layout: 'packed', color: false, orientation: 'portrait', outputPath: `${dir}/pal-packed-bw.pdf` });
  // An assessment graded with an earlier version keeps its points.
  d.e5.grid.legacy = true;
  const fixed = [3, 3, 2, 3, 3, 3, 3];
  d.e5.grid.categories.flatMap((c) => c.rows).forEach((r, i) => (r.fixedPoints = fixed[i]));
  d.e5.grid.target = 20;
  await exportExamPdf(d.e5, d.c5, { studentIds: ids5.slice(0, 2), layout: 'perPage', color: true, orientation: 'portrait', outputPath: `${dir}/comp-legacy.pdf` });
  navigate('exam', d.e5.id, { tab: 'grading', studentId: d.c5.students[0].id });
  await shot('02c-grading-legacy');
  navigate('exam', d.e5.id, { tab: 'grid' });
  await shot('02d-grid-legacy');
  await window.api.selftestLog('legacy', d.c5.students.map((s) => scoreStudent(d.e5.grid, d.e5.results[s.id])));
  d.e5.grid.legacy = false;
  await exportExamPdf(d.eg, d.c3, { studentIds: d.c3.students.map((s) => s.id), layout: 'packed', color: true, orientation: 'portrait', outputPath: `${dir}/group-packed.pdf` });
  await exportBlankGrid(d.gw, { layout: 'packed', color: true, orientation: 'portrait', outputPath: `${dir}/blank-roles.pdf` });
  await window.api.selftestLog('group', d.c3.students.map((s) => ({ name: s.firstName, ...scoreStudent(d.eg.grid, d.eg.results[s.id], roleMap(d.eg)[s.id]?.roleId) })));
  await exportExamPdf(d.e5, d.c5, { studentIds: ids5, layout: 'summary', color: true, orientation: 'portrait', outputPath: `${dir}/summary-comp.pdf` });
  await exportExamPdf(d.e3, d.c3, { studentIds: ids3, layout: 'summary', color: false, orientation: 'portrait', outputPath: `${dir}/summary-pal-bw.pdf` });
  await exportExamPdf(d.e3, d.c3, { studentIds: ids3, layout: 'summary', color: true, orientation: 'landscape', outputPath: `${dir}/summary-pal.pdf` });
  await exportExamPdf(d.e5, d.c5, { studentIds: ids5, layout: 'summary', color: false, orientation: 'portrait', outputPath: `${dir}/summary-comp-bw.pdf` });
  d.eg.grid.categories[0].rows[0].inSummary = true;
  d.eg.grid.categories[1].rows[0].inSummary = true;
  await exportExamPdf(d.eg, d.c3, { studentIds: ids3, layout: 'summary', color: true, orientation: 'portrait', outputPath: `${dir}/summary-roles.pdf` });
  // One grid per role with the same skill ticked in both roles: one column.
  const idsR = d.c3.students.map((s) => s.id);
  await exportExamPdf(d.er, d.c3, { studentIds: idsR, layout: 'summary', color: true, orientation: 'portrait', outputPath: `${dir}/summary-roles-same.pdf` });
  const beforeR = idsR.map((id) => examScoreOf(d.er, id).score);
  // Switch to the same grid for every role: marks follow each student.
  mergeRoleGrids(d.er.grid, d.er);
  const afterR = idsR.map((id) => examScoreOf(d.er, id).score);
  await exportExamPdf(d.er, d.c3, { studentIds: idsR, layout: 'summary', color: true, orientation: 'portrait', outputPath: `${dir}/summary-shared-roles.pdf` });
  navigate('exam', d.er.id, { tab: 'grid' });
  await shot('12c-exam-shared-roles');
  navigate('exam', d.er.id, { tab: 'grading' });
  await shot('12d-grading-shared-roles');
  await window.api.selftestLog('sharedRoles', { before: beforeR, after: afterR, same: JSON.stringify(beforeR) === JSON.stringify(afterR), roles: d.er.grid.roles.map((r) => r.name), columns: summaryColumns(d.er.grid).length });
  await window.api.selftestLog('summaryRows', { e5: summaryColumns(d.e5.grid).map((it) => it.row.level), eg: summaryColumns(d.eg.grid).map((it) => it.row.level) });
  await exportBlankGrid(d.comp, { layout: 'packed', color: true, orientation: 'portrait', outputPath: `${dir}/blank-comp-fill.pdf` });
  await exportBlankGrid(d.pal, { layout: 'perPage', color: true, orientation: 'landscape', outputPath: `${dir}/blank-pal.pdf` });
  store.data.settings.lang = 'en';
  navigate('exam', d.e5.id, { tab: 'grading' });
  await shot('09-grading-en');
  await exportExamPdf(d.e5, d.c5, { studentIds: ids5.slice(0, 2), layout: 'perPage', color: true, orientation: 'portrait', outputPath: `${dir}/comp-en.pdf` });
  store.data.settings.lang = 'fr';
  store.update = { current: '0.5.0', latest: '0.5.1', available: true, canInstall: true };
  navigate('exams');
  store.toasts.splice(0);
  await shot('14-update');
  store.toasts.splice(0);
  for (const [w, h] of [[1000, 680], [760, 560]]) {
    await window.api.selftestResize(w, h);
    await wait(300);
    store.toasts.splice(0);
    navigate('exams');
    await shot(`20-small-${w}-exams`);
    navigate('exam', d.e5.id, { tab: 'grading' });
    await shot(`21-small-${w}-grading`);
    navigate('exam', d.eg.id, { tab: 'grading' });
    await shot(`22-small-${w}-group`);
    navigate('grid', d.comp.id);
    await shot(`23-small-${w}-grid`);
    navigate('grid', d.pal.id);
    await shot(`24-small-${w}-paliers`);
    navigate('exam', d.e3.id, { tab: 'grading' });
    await shot(`25-small-${w}-paliers-grading`);
    navigate('exam', d.e5.id, { tab: 'export' });
    await shot(`26-small-${w}-export`);
  }
  await wait(300);
  await window.api.selftestDone();
}
