// Feedback for the student in three parts: strengths, what to work on, advice.
// result.feedback = { strengths: [text], toWork: [text], advice: [text] }.
export const FEEDBACK_KINDS = [
  { key: 'strengths', color: '#16a34a', icon: 'check' },
  { key: 'toWork', color: '#d97706', icon: 'alert' },
  { key: 'advice', color: '#2563eb', icon: 'arrow' },
];

// Lines written for one part, without the empty ones.
export function feedbackItems(result, kind) {
  const list = result?.feedback?.[kind];
  return Array.isArray(list) ? list.map((x) => String(x || '').trim()).filter(Boolean) : [];
}

export function hasFeedback(result) {
  return FEEDBACK_KINDS.some((k) => feedbackItems(result, k.key).length > 0);
}

// Lines already written for the other students of the assessment, the most used first.
export function feedbackSuggestions(exam, kind) {
  const count = new Map();
  for (const r of Object.values(exam?.results || {})) {
    for (const text of new Set(feedbackItems(r, kind))) {
      const key = text.toLowerCase();
      const cur = count.get(key);
      if (cur) cur.n++;
      else count.set(key, { text, n: 1 });
    }
  }
  return [...count.values()].sort((a, b) => b.n - a.n || a.text.localeCompare(b.text, 'fr')).map((x) => x.text);
}
