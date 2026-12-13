// Search of a student by name: accents and case ignored, words in any order.
export function fold(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

export function nameMatches(student, query) {
  const words = fold(query).split(/[\s,]+/).filter(Boolean);
  if (!words.length) return true;
  const name = fold(`${student?.lastName || ''} ${student?.firstName || ''}`).replace(/[-']/g, ' ');
  const tokens = name.split(/\s+/);
  // Each word starts one of the parts of the name (or appears inside it).
  return words.every((w) => tokens.some((tok) => tok.startsWith(w.replace(/[-']/g, ' '))) || name.includes(w));
}
