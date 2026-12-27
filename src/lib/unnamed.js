// Copies without a name: kept on the assessment under a code name, graded like
// a student, then given to the right student once known.
// exam.unnamed = [{ id, code }], their results in exam.results[id] as for a student.
import { uid, sortStudents } from './model.js';
import { richText } from './richtext.js';

export function unnamedOf(exam) {
  return Array.isArray(exam?.unnamed) ? exam.unnamed : [];
}

// As students, to list, grade and print them.
export function unnamedStudents(exam) {
  return unnamedOf(exam).map((u) => ({ id: u.id, lastName: u.code, firstName: '', unnamed: true }));
}

// The students of the class, then the copies without a name. Not in group work.
export function examStudents(exam, cls) {
  const list = sortStudents(cls?.students || []);
  return exam?.grid?.groupWork ? list : [...list, ...unnamedStudents(exam)];
}

export function isUnnamed(exam, id) {
  return unnamedOf(exam).some((u) => u.id === id);
}

export function nextUnnamedCode(exam, base) {
  const used = new Set(unnamedOf(exam).map((u) => u.code));
  let n = unnamedOf(exam).length + 1;
  while (used.has(`${base} ${n}`)) n++;
  return `${base} ${n}`;
}

export function addUnnamed(exam, code) {
  if (!Array.isArray(exam.unnamed)) exam.unnamed = [];
  const u = { id: `unnamed-${uid()}`, code: String(code || '').trim() || nextUnnamedCode(exam, '?') };
  exam.unnamed.push(u);
  return u;
}

export function renameUnnamed(exam, id, code) {
  const u = unnamedOf(exam).find((x) => x.id === id);
  if (u && String(code || '').trim()) u.code = String(code).trim();
}

export function removeUnnamed(exam, id) {
  exam.unnamed = unnamedOf(exam).filter((u) => u.id !== id);
  if (exam.results) delete exam.results[id];
}

// Something already entered for this student (marks, comment, production...).
export function hasWork(result) {
  if (!result) return false;
  const filled = (o) => o && Object.values(o).some((v) => v !== null && v !== undefined && String(v).trim() !== '');
  return (
    filled(result.marks) ||
    filled(result.comments) ||
    !!richText(result.comment) ||
    !!richText(result.content) ||
    !!result.offTopic ||
    (result.adjustments || []).length > 0 ||
    Object.values(result.feedback || {}).some((l) => (l || []).some((x) => String(x || '').trim()))
  );
}

// Gives the copy to a student: its result replaces the student's.
export function assignUnnamed(exam, id, studentId) {
  if (!isUnnamed(exam, id) || !studentId) return false;
  if (!exam.results) exam.results = {};
  const r = exam.results[id];
  if (r) exam.results[studentId] = r;
  else delete exam.results[studentId];
  delete exam.results[id];
  exam.unnamed = unnamedOf(exam).filter((u) => u.id !== id);
  return true;
}
