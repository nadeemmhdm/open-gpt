// Exact answers for common school / everyday maths. Whole-question matches only.
const N = '(-?\\d+(?:\\.\\d+)?)';
const fmt = (n: number) => Number(n.toFixed(4)).toLocaleString('en-IN');
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
const ints = (s: string) => (s.match(/\d+/g) ?? []).map(Number);

type Rule = [RegExp, (m: RegExpMatchArray) => string | null];

const RULES: Rule[] = [
  [new RegExp(`^${N}\\s*% (?:off|discount on) ${N}$`), (m) => {
    const [p, v] = [+m[1], +m[2]];
    return `**Final price: ${fmt(v - (v * p) / 100)}**\n\nDiscount = ${fmt(v)} × ${p}% = ${fmt((v * p) / 100)}`;
  }],
  [/^(lcm|hcf|gcd) (?:of )?(\d+(?:\s*(?:,|and|&)\s*\d+)+)$/, (m) => {
    const xs = ints(m[2]);
    if (xs.some((x) => x === 0 || x > 1e9)) return null;
    const r = xs.reduce((a, b) => (m[1] === 'lcm' ? (a / gcd(a, b)) * b : gcd(a, b)));
    return Number.isSafeInteger(r) ? `**${m[1].toUpperCase()} of ${xs.join(', ')} is ${fmt(r)}.**` : null;
  }],
  [/^is (\d+) (?:a )?prime(?: number)?$/, (m) => {
    const n = +m[1];
    if (n > 1e12) return null;
    if (n < 2) return `**${n} is not prime.** Primes start at 2.`;
    for (let d = 2; d * d <= n; d++) {
      if (n % d === 0) return `**${n} is not prime.**\n\n${n} = ${d} × ${n / d}`;
    }
    return `**Yes, ${n} is prime.** Its only factors are 1 and ${n}.`;
  }],
  [/^(?:factorial (?:of )?(\d+)|(\d+)!)$/, (m) => {
    const n = +(m[1] ?? m[2]);
    if (n > 170) return null;
    let r = 1n;
    for (let i = 2n; i <= BigInt(n); i++) r *= i;
    return `**${n}! = ${r.toString()}**`;
  }],
  [new RegExp(`^(simple|compound) interest (?:on|for) ${N} at ${N}\\s*% for ${N} (?:years?|yrs?)$`), (m) => {
    const [p, r, t] = [+m[2], +m[3], +m[4]];
    const si = m[1] === 'simple';
    const total = si ? p * (1 + (r * t) / 100) : p * (1 + r / 100) ** t;
    if (!Number.isFinite(total)) return null;
    const formula = si ? 'SI = P × R × T / 100' : 'A = P × (1 + R/100)^T, compounded yearly';
    return `**Interest: ${fmt(total - p)}** (total ${fmt(total)})\n\n${formula}`;
  }],
];

function clean(input: string): string {
  let s = input.toLowerCase();
  // Drop thousands separators, but keep the commas that list numbers for LCM / HCF.
  if (!/\b(lcm|hcf|gcd)\b/.test(s)) s = s.replace(/(\d),(?=\d{2,3}\b)/g, '$1');
  return s
    // Drop polite lead-ins so "can you tell me the LCM of..." still matches.
    .replace(/^(?:(?:can|could) you |please |tell me |hey )+/, '')
    .replace(/^(?:what is|whats|what's|find|calculate|the)\s+(?:the\s+)?/, '')
    .replace(/[?.\s]+$/, '')
    .trim();
}

export function solveLogic(input: string): string | null {
  const s = clean(input);
  for (const [re, run] of RULES) {
    const m = s.match(re);
    if (m) return run(m);
  }
  return null;
}
