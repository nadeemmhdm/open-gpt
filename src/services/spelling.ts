// Fixes typos in the words that decide how a question is routed. Deliberately small:
// a wrong "correction" is worse than a missed one, so the model handles everything else.
const VOCAB = ['calculate', 'percentage', 'factorial', 'interest', 'compound', 'simple', 'discount',
  'average', 'equation', 'weather', 'temperature', 'developer', 'features', 'security', 'privacy'];
const COMMON: Record<string, string> = {
  waht: 'what', wat: 'what', whta: 'what', teh: 'the', pls: 'please', plz: 'please',
  prme: 'prime', priem: 'prime', slove: 'solve', sovle: 'solve', helo: 'hello', thnaks: 'thanks',
};
const REAL = new Set(['sample', 'dimple', 'pimple', 'feather', 'leather', 'heather', 'interact', 'securely']);

/** One insert, delete, substitution or swap of neighbours. */
function oneEdit(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length > b.length) return a.slice(i + 1) === b.slice(i);
  if (a.length < b.length) return a.slice(i) === b.slice(i + 1);
  return a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

export function correctSpelling(input: string): string {
  if (/```|https?:\/\/|["'`]/.test(input)) return input;
  return input.replace(/[A-Za-z]+/g, (word) => {
    const w = word.toLowerCase();
    if (COMMON[w]) return COMMON[w];
    if (w.length < 6 || VOCAB.includes(w) || REAL.has(w)) return word;
    // Plurals and verb forms are not typos.
    const hit = VOCAB.find((v) => oneEdit(w, v) && !(w.startsWith(v) || v.startsWith(w)));
    return hit ?? word;
  });
}
