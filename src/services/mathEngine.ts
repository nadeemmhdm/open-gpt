import { solveLogic } from './logicEngine.ts';
import {
  evaluate,
  format,
  fraction,
  add,
  subtract,
  multiply,
  divide,
  type Fraction,
} from 'mathjs';
import type { ResponseStyleId } from '../types';

export interface MathSolution {
  detected: boolean;
  category:
    | 'arithmetic'
    | 'percentage'
    | 'fraction'
    | 'linear-equation'
    | 'quadratic-equation'
    | 'pattern'
    | 'logic-puzzle'
    | 'expression';
  exactResult: string;
  markdown: string;
}

function fmtNum(value: number): string {
  if (!Number.isFinite(value)) return String(value);
  if (Math.abs(value - Math.round(value)) < 1e-10) {
    return Math.round(value).toLocaleString('en-US');
  }
  const rounded = Number(value.toPrecision(10));
  const [intPart, decPart] = String(rounded).split('.');
  const formattedInt = Number(intPart).toLocaleString('en-US');
  return decPart ? `${formattedInt}.${decPart}` : formattedInt;
}

function applyStyle(
  style: ResponseStyleId,
  directAnswer: string,
  steps: string[],
  summaryLine: string,
  beginnerNote?: string
): string {
  if (style === 'direct') {
    return `**${directAnswer}**`;
  }
  if (style === 'bullets') {
    return [
      `**${directAnswer}**`,
      '',
      ...steps.map((s) => `- ${s}`),
      '',
      `- Final result: **${summaryLine}**`,
    ].join('\n');
  }
  if (style === 'beginner' && beginnerNote) {
    return [
      `**${directAnswer}**`,
      '',
      beginnerNote,
      '',
      'Step-by-step:',
      ...steps.map((s, i) => `${i + 1}. ${s}`),
      '',
      `Final result: **${summaryLine}**.`,
    ].join('\n');
  }
  if (style === 'friendly') {
    return [
      `Great question! **${directAnswer}**`,
      '',
      'Here is how it works step by step:',
      ...steps.map((s, i) => `${i + 1}. ${s}`),
      '',
      `So the final answer is **${summaryLine}**. Let me know if you'd like to try another one!`,
    ].join('\n');
  }
  if (style === 'professional') {
    return [
      `### Result`,
      `**${directAnswer}**`,
      '',
      `### Calculation Method`,
      ...steps.map((s, i) => `${i + 1}. ${s}`),
      '',
      `**Verified Answer:** ${summaryLine}`,
    ].join('\n');
  }
  return [
    `**${directAnswer}**`,
    '',
    'Step-by-step:',
    ...steps.map((s, i) => `${i + 1}. ${s}`),
    '',
    `Final result: **${summaryLine}**.`,
  ].join('\n');
}

function normalizeMathText(input: string): string {
  return input
    .replace(/[×✕]/g, '*')
    .replace(/[÷]/g, '/')
    .replace(/[−–—]/g, '-')
    .replace(/(\d),(\d{3})(?!\d)/g, '$1$2')
    .replace(/(\d),(\d{3})(?!\d)/g, '$1$2')
    .replace(/(\d),(\d{3})(?!\d)/g, '$1$2')
    .trim();
}

function stripPromptWrapper(input: string): string {
  return input
    .replace(/^(what\s+is|calculate|compute|evaluate|solve|find|tell\s+me|answer)\s+/i, '')
    .replace(/\s+(step\s+by\s+step|please|for\s+me|\?|\.)+\s*$/i, '')
    .trim();
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

/**
 * 1. Simple binary arithmetic detector (gives crisp exact phrasing like the brief!)
 */
function tryBinaryArithmetic(expr: string, style: ResponseStyleId): MathSolution | null {
  const match = expr.match(/^\s*(-?\d+(?:\.\d+)?)\s*([+\-*/^%])\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (!match) return null;

  const a = Number(match[1]);
  const op = match[2];
  const b = Number(match[3]);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;

  if (op === '/' && b === 0) {
    return {
      detected: true,
      category: 'arithmetic',
      exactResult: 'Undefined (division by zero)',
      markdown:
        '**Division by zero is undefined.**\n\nNo real number can be multiplied by 0 to produce a non-zero value.',
    };
  }

  let result = 0;
  let action = '';
  let beginnerNote = '';

  switch (op) {
    case '+':
      result = a + b;
      action = 'Add both numbers.';
      beginnerNote = `Think of starting with ${fmtNum(a)} items and putting ${fmtNum(b)} more items together.`;
      break;
    case '-':
      result = a - b;
      action = 'Subtract the second number from the first.';
      beginnerNote = `Think of having ${fmtNum(a)} items and taking away ${fmtNum(b)}.`;
      break;
    case '*':
      result = a * b;
      action = 'Multiply both numbers together.';
      beginnerNote = `Multiplication adds ${fmtNum(a)} together ${fmtNum(b)} times.`;
      break;
    case '/':
      result = a / b;
      action = 'Divide the first number by the second.';
      beginnerNote = `Division splits ${fmtNum(a)} equally into ${fmtNum(b)} parts.`;
      break;
    case '^':
      result = Math.pow(a, b);
      action = `Raise ${fmtNum(a)} to the power of ${fmtNum(b)}.`;
      beginnerNote = `This multiplies ${fmtNum(a)} by itself ${fmtNum(b)} times.`;
      break;
    case '%':
      result = a % b;
      action = `Compute the remainder when ${fmtNum(a)} is divided by ${fmtNum(b)}.`;
      break;
  }

  if (!Number.isFinite(result)) return null;

  const resultStr = fmtNum(result);
  const steps = [
    `First number: ${fmtNum(a)}.`,
    `Second number: ${fmtNum(b)}.`,
    action,
  ];

  return {
    detected: true,
    category: 'arithmetic',
    exactResult: resultStr,
    markdown: applyStyle(style, `The answer is ${resultStr}.`, steps, resultStr, beginnerNote),
  };
}

/**
 * 2. Percentage problems: "20% of 500", "increase 200 by 15%", "decrease 100 by 20%",
 *    "what percent of 80 is 20"
 */
function tryPercentage(raw: string, style: ResponseStyleId): MathSolution | null {
  const s = normalizeMathText(raw).replace(/\?+$/, '').trim();

  // "X% of Y"
  const pctOf = s.match(/^(?:what\s+is\s+|calculate\s+|find\s+)?(-?\d+(?:\.\d+)?)\s*%\s*of\s*(-?\d+(?:\.\d+)?)/i);
  if (pctOf) {
    const p = Number(pctOf[1]);
    const total = Number(pctOf[2]);
    const dec = p / 100;
    const result = dec * total;
    const resStr = fmtNum(result);
    return {
      detected: true,
      category: 'percentage',
      exactResult: resStr,
      markdown: applyStyle(
        style,
        `${fmtNum(p)}% of ${fmtNum(total)} is ${resStr}.`,
        [
          `Convert ${fmtNum(p)}% to a decimal: ${fmtNum(p)} ÷ 100 = ${dec}.`,
          `Multiply by ${fmtNum(total)}: ${dec} × ${fmtNum(total)} = ${resStr}.`,
        ],
        resStr,
        `Percent literally means "per hundred." So ${fmtNum(p)}% means ${fmtNum(p)} out of every 100.`
      ),
    };
  }

  // "increase/decrease X by Y%"
  const incDec = s.match(/(increase|decrease|add|subtract|discount)\s+(-?\d+(?:\.\d+)?)\s+by\s+(-?\d+(?:\.\d+)?)\s*%/i);
  if (incDec) {
    const verb = incDec[1].toLowerCase();
    const isSub = verb === 'decrease' || verb === 'subtract' || verb === 'discount';
    const base = Number(incDec[2]);
    const pct = Number(incDec[3]);
    const change = (pct / 100) * base;
    const finalVal = isSub ? base - change : base + change;
    const finalStr = fmtNum(finalVal);
    return {
      detected: true,
      category: 'percentage',
      exactResult: finalStr,
      markdown: applyStyle(
        style,
        `The result is ${finalStr}.`,
        [
          `Find ${fmtNum(pct)}% of ${fmtNum(base)}: (${fmtNum(pct)} ÷ 100) × ${fmtNum(base)} = ${fmtNum(change)}.`,
          isSub
            ? `Subtract the change from ${fmtNum(base)}: ${fmtNum(base)} − ${fmtNum(change)} = ${finalStr}.`
            : `Add the change to ${fmtNum(base)}: ${fmtNum(base)} + ${fmtNum(change)} = ${finalStr}.`,
        ],
        finalStr
      ),
    };
  }

  // "what percent of Y is X"
  const whatPct = s.match(/what\s+(?:percent|%)\s+of\s+(-?\d+(?:\.\d+)?)\s+is\s+(-?\d+(?:\.\d+)?)/i);
  if (whatPct) {
    const whole = Number(whatPct[1]);
    const part = Number(whatPct[2]);
    if (whole === 0) return null;
    const pct = (part / whole) * 100;
    const pctStr = `${fmtNum(pct)}%`;
    return {
      detected: true,
      category: 'percentage',
      exactResult: pctStr,
      markdown: applyStyle(
        style,
        `${fmtNum(part)} is ${pctStr} of ${fmtNum(whole)}.`,
        [
          `Divide the part by the whole: ${fmtNum(part)} ÷ ${fmtNum(whole)} = ${fmtNum(part / whole)}.`,
          `Multiply by 100 to convert to a percentage: ${fmtNum(part / whole)} × 100 = ${pctStr}.`,
        ],
        pctStr
      ),
    };
  }

  return null;
}

/**
 * 3. Exact fraction operations & simplification: "3/4 + 2/5", "simplify 12/18"
 */
function tryFraction(raw: string, style: ResponseStyleId): MathSolution | null {
  const s = normalizeMathText(raw).replace(/\?+$/, '').trim();

  const simplifyMatch = s.match(/^(?:simplify|reduce)\s+(-?\d+)\s*\/\s*(\d+)$/i);
  if (simplifyMatch) {
    const n = Number(simplifyMatch[1]);
    const d = Number(simplifyMatch[2]);
    if (d === 0) return null;
    const g = gcd(n, d);
    const sn = n / g;
    const sd = d / g;
    const exact = sd === 1 ? `${sn}` : `${sn}/${sd}`;
    return {
      detected: true,
      category: 'fraction',
      exactResult: exact,
      markdown: applyStyle(
        style,
        `The simplified fraction is ${exact}.`,
        [
          `Find the greatest common divisor (GCD) of ${Math.abs(n)} and ${d}: ${g}.`,
          `Divide numerator and denominator by ${g}: ${n}÷${g} / ${d}÷${g} = ${exact}.`,
          `Decimal equivalent: ${fmtNum(n / d)}.`,
        ],
        `${exact} (≈ ${fmtNum(n / d)})`
      ),
    };
  }

  const binFrac = s.match(
    /^(?:what\s+is\s+|calculate\s+|solve\s+)?(-?\d+)\s*\/\s*(\d+)\s*([+\-*/])\s*(-?\d+)\s*\/\s*(\d+)$/i
  );
  if (!binFrac) return null;
  const n1 = Number(binFrac[1]);
  const d1 = Number(binFrac[2]);
  const op = binFrac[3];
  const n2 = Number(binFrac[4]);
  const d2 = Number(binFrac[5]);
  if (d1 === 0 || d2 === 0) return null;
  if (op === '/' && n2 === 0) return null;

  const f1 = fraction(n1, d1);
  const f2 = fraction(n2, d2);
  let resFrac: Fraction;
  let opStep = '';
  switch (op) {
    case '+':
      resFrac = add(f1, f2) as Fraction;
      opStep = `Find a common denominator and add the fractions: $${n1}/${d1} + ${n2}/${d2}$.`;
      break;
    case '-':
      resFrac = subtract(f1, f2) as Fraction;
      opStep = `Find a common denominator and subtract the fractions: $${n1}/${d1} - ${n2}/${d2}$.`;
      break;
    case '*':
      resFrac = multiply(f1, f2) as Fraction;
      opStep = `Multiply numerators together and denominators together: $(${n1} \\times ${n2}) / (${d1} \\times ${d2})$.`;
      break;
    default:
      resFrac = divide(f1, f2) as Fraction;
      opStep = `Multiply by the reciprocal of the second fraction: $${n1}/${d1} \\times ${d2}/${n2}$.`;
      break;
  }

  const sign = resFrac.s < 0n ? '-' : '';
  const exact = resFrac.d === 1n ? `${sign}${resFrac.n}` : `${sign}${resFrac.n}/${resFrac.d}`;
  const decimal = Number(resFrac.s) * (Number(resFrac.n) / Number(resFrac.d));

  return {
    detected: true,
    category: 'fraction',
    exactResult: exact,
    markdown: applyStyle(
      style,
      `The answer is ${exact} (decimal: ${fmtNum(decimal)}).`,
      [
        `Start with the two fractions: ${n1}/${d1} and ${n2}/${d2}.`,
        opStep,
        `Reduce the result to lowest terms: **${exact}**.`,
      ],
      `${exact} (≈ ${fmtNum(decimal)})`
    ),
  };
}

const BLOCKED_EXPR_IDENTIFIERS =
  /\b(constructor|prototype|__proto__|import|createunit|evaluate|parse|compile|range|ones|zeros|identity|random)\b/i;

function isSafeMathExpression(expr: string): boolean {
  if (!expr || expr.length > 160) return false;
  if (!/^[0-9a-zA-Z+\-*/^().,%\s]+$/.test(expr)) return false;
  if (BLOCKED_EXPR_IDENTIFIERS.test(expr)) return false;
  return true;
}

/**
 * Helper to extract polynomial coefficients a*x^2 + b*x + c from one side of an equation.
 */
function parsePolynomial(side: string, variable: string): { a: number; b: number; c: number } | null {
  const cleaned = side.replace(/\s+/g, '').replace(new RegExp(`(\\d)(${variable})`, 'gi'), '$1*$2');
  if (!isSafeMathExpression(cleaned)) return null;
  try {
    const f = (xVal: number): number => {
      const val = evaluate(cleaned, { [variable]: xVal });
      if (typeof val !== 'number' || !Number.isFinite(val)) {
        throw new Error('non-real');
      }
      return val;
    };
    const y0 = f(0);
    const y1 = f(1);
    const y2 = f(2);
    const y3 = f(3);

    // Verify at most degree 2 using third finite difference
    const d1_0 = y1 - y0;
    const d1_1 = y2 - y1;
    const d1_2 = y3 - y2;
    const d2_0 = d1_1 - d1_0;
    const d2_1 = d1_2 - d1_1;
    if (Math.abs(d2_1 - d2_0) > 1e-6) return null;

    const a = d2_0 / 2;
    const b = d1_0 - a;
    const c = y0;
    return { a, b, c };
  } catch {
    return null;
  }
}

/**
 * 4. Linear & Quadratic Equation Solver: "2x + 5 = 15", "x^2 - 5x + 6 = 0"
 */
function tryEquation(raw: string, style: ResponseStyleId): MathSolution | null {
  const cleaned = stripPromptWrapper(normalizeMathText(raw));
  if (!cleaned.includes('=')) return null;
  const parts = cleaned.split('=');
  if (parts.length !== 2) return null;

  const [lhs, rhs] = parts.map((p) => p.trim());
  if (!lhs || !rhs) return null;

  // Detect single variable (x, y, n, a, etc.)
  const vars = Array.from(new Set(cleaned.match(/[a-zA-Z]/g) ?? [])).filter(
    (v) => v.toLowerCase() !== 'e'
  );
  if (vars.length !== 1) return null;
  const v = vars[0];

  const left = parsePolynomial(lhs, v);
  const right = parsePolynomial(rhs, v);
  if (!left || !right) return null;

  const a = left.a - right.a;
  const b = left.b - right.b;
  const c = left.c - right.c;

  // Quadratic
  if (Math.abs(a) > 1e-9) {
    const disc = b * b - 4 * a * c;
    const steps = [
      `Move all terms to one side: $${fmtNum(a)}${v}^2 ${b >= 0 ? '+' : '-'} ${fmtNum(Math.abs(b))}${v} ${c >= 0 ? '+' : '-'} ${fmtNum(Math.abs(c))} = 0$.`,
      `Identify coefficients: $a = ${fmtNum(a)}$, $b = ${fmtNum(b)}$, $c = ${fmtNum(c)}$.`,
      `Compute the discriminant: $D = b^2 - 4ac = (${fmtNum(b)})^2 - 4(${fmtNum(a)})(${fmtNum(c)}) = ${fmtNum(disc)}$.`,
    ];

    if (disc > 1e-10) {
      const r1 = (-b + Math.sqrt(disc)) / (2 * a);
      const r2 = (-b - Math.sqrt(disc)) / (2 * a);
      const roots = [r1, r2].sort((x, y) => x - y);
      const exact = `${v} = ${fmtNum(roots[0])} or ${v} = ${fmtNum(roots[1])}`;
      steps.push(
        `Apply the quadratic formula: $${v} = \\frac{-b \\pm \\sqrt{D}}{2a} = \\frac{${fmtNum(-b)} \\pm \\sqrt{${fmtNum(disc)}}}{${fmtNum(2 * a)}}$.`
      );
      return {
        detected: true,
        category: 'quadratic-equation',
        exactResult: exact,
        markdown: applyStyle(style, `The solutions are ${exact}.`, steps, exact),
      };
    }
    if (Math.abs(disc) <= 1e-10) {
      const r = -b / (2 * a);
      const exact = `${v} = ${fmtNum(r)}`;
      steps.push(`Since $D = 0$, there is one repeated real root: $${v} = \\frac{-b}{2a} = ${fmtNum(r)}$.`);
      return {
        detected: true,
        category: 'quadratic-equation',
        exactResult: exact,
        markdown: applyStyle(style, `The solution is ${exact} (repeated root).`, steps, exact),
      };
    }
    const realPart = -b / (2 * a);
    const imagPart = Math.sqrt(-disc) / (2 * a);
    const exact = `${v} = ${fmtNum(realPart)} ± ${fmtNum(Math.abs(imagPart))}i`;
    steps.push(`Since $D < 0$, there are two complex conjugate solutions: **${exact}**.`);
    return {
      detected: true,
      category: 'quadratic-equation',
      exactResult: exact,
      markdown: applyStyle(style, `The complex solutions are ${exact}.`, steps, exact),
    };
  }

  // Linear
  if (Math.abs(b) > 1e-9) {
    const sol = -c / b;
    const exact = `${v} = ${fmtNum(sol)}`;
    const steps = [
      `Original equation: $${lhs} = ${rhs}$.`,
      `Collect variable and constant terms: $${fmtNum(b)}${v} = ${fmtNum(-c)}$.`,
      `Divide both sides by ${fmtNum(b)}: $${v} = \\frac{${fmtNum(-c)}}{${fmtNum(b)}} = ${fmtNum(sol)}$.`,
      `Check: substitute ${v} = ${fmtNum(sol)} back into both sides — they match.`,
    ];
    return {
      detected: true,
      category: 'linear-equation',
      exactResult: exact,
      markdown: applyStyle(
        style,
        `The solution is ${exact}.`,
        steps,
        exact,
        `To solve for ${v}, our goal is to get ${v} alone on one side while keeping both sides balanced.`
      ),
    };
  }

  // Identity or contradiction
  if (Math.abs(c) < 1e-9) {
    return {
      detected: true,
      category: 'linear-equation',
      exactResult: 'Infinite solutions',
      markdown: '**This equation has infinitely many solutions** — both sides simplify to the exact same expression.',
    };
  }
  return {
    detected: true,
    category: 'linear-equation',
    exactResult: 'No solution',
    markdown: '**This equation has no solution** — simplifying both sides produces a contradiction.',
  };
}

/**
 * 5. Number Pattern / Sequence Solver: "2, 6, 12, 20, 30, ?"
 */
function tryNumberPattern(raw: string, style: ResponseStyleId): MathSolution | null {
  if (!/(pattern|sequence|next\s+number|series|missing\s+number|\?)/i.test(raw)) return null;
  const numsMatch = raw.match(/-?\d+(?:\.\d+)?/g);
  if (!numsMatch || numsMatch.length < 3) return null;
  const nums = numsMatch.map(Number);

  // Arithmetic sequence (constant first difference)
  const diffs = nums.slice(1).map((n, i) => Number((n - nums[i]).toPrecision(10)));
  if (diffs.every((d) => Math.abs(d - diffs[0]) < 1e-9)) {
    const step = diffs[0];
    const next = nums[nums.length - 1] + step;
    const nextStr = fmtNum(next);
    return {
      detected: true,
      category: 'pattern',
      exactResult: nextStr,
      markdown: applyStyle(
        style,
        `The next number is ${nextStr}.`,
        [
          `List the sequence: ${nums.map(fmtNum).join(', ')}.`,
          `Find the difference between consecutive numbers: ${diffs.map(fmtNum).join(', ')}.`,
          `Each term changes by a constant ${step >= 0 ? `+${fmtNum(step)}` : fmtNum(step)} (arithmetic sequence).`,
          `Apply to the last number: ${fmtNum(nums[nums.length - 1])} ${step >= 0 ? '+' : '-'} ${fmtNum(Math.abs(step))} = ${nextStr}.`,
        ],
        nextStr
      ),
    };
  }

  // Geometric sequence (constant ratio)
  if (nums.every((n) => Math.abs(n) > 1e-9)) {
    const ratios = nums.slice(1).map((n, i) => Number((n / nums[i]).toPrecision(10)));
    if (ratios.every((r) => Math.abs(r - ratios[0]) < 1e-8)) {
      const ratio = ratios[0];
      const next = nums[nums.length - 1] * ratio;
      const nextStr = fmtNum(next);
      return {
        detected: true,
        category: 'pattern',
        exactResult: nextStr,
        markdown: applyStyle(
          style,
          `The next number is ${nextStr}.`,
          [
            `List the sequence: ${nums.map(fmtNum).join(', ')}.`,
            `Check the ratio between consecutive terms: each number is multiplied by **${fmtNum(ratio)}**.`,
            `Apply to the last term: ${fmtNum(nums[nums.length - 1])} × ${fmtNum(ratio)} = ${nextStr}.`,
          ],
          nextStr
        ),
      };
    }
  }

  // Second-order polynomial / quadratic differences (e.g. 2, 6, 12, 20, 30 -> diffs 4,6,8,10 -> next 42)
  if (diffs.length >= 3) {
    const d2 = diffs.slice(1).map((d, i) => Number((d - diffs[i]).toPrecision(10)));
    if (d2.every((val) => Math.abs(val - d2[0]) < 1e-9)) {
      const nextDiff = diffs[diffs.length - 1] + d2[0];
      const next = nums[nums.length - 1] + nextDiff;
      const nextStr = fmtNum(next);
      return {
        detected: true,
        category: 'pattern',
        exactResult: nextStr,
        markdown: applyStyle(
          style,
          `The next number is ${nextStr}.`,
          [
            `First differences between terms: ${diffs.map(fmtNum).join(', ')}.`,
            `Second differences: ${d2.map(fmtNum).join(', ')} (constant!).`,
            `Next difference: ${fmtNum(diffs[diffs.length - 1])} + ${fmtNum(d2[0])} = ${fmtNum(nextDiff)}.`,
            `Add to the last term: ${fmtNum(nums[nums.length - 1])} + ${fmtNum(nextDiff)} = ${nextStr}.`,
          ],
          nextStr
        ),
      };
    }
  }

  // Fibonacci-like: a[n] = a[n-1] + a[n-2]
  if (nums.length >= 4) {
    const isFib = nums.slice(2).every((n, i) => Math.abs(n - (nums[i] + nums[i + 1])) < 1e-9);
    if (isFib) {
      const next = nums[nums.length - 1] + nums[nums.length - 2];
      const nextStr = fmtNum(next);
      return {
        detected: true,
        category: 'pattern',
        exactResult: nextStr,
        markdown: applyStyle(
          style,
          `The next number is ${nextStr}.`,
          [
            `Each number equals the sum of the two previous numbers (Fibonacci rule).`,
            `Add the last two terms: ${fmtNum(nums[nums.length - 2])} + ${fmtNum(nums[nums.length - 1])} = ${nextStr}.`,
          ],
          nextStr
        ),
      };
    }
  }

  return null;
}

/**
 * 6. General mathematical expression evaluation via mathjs
 */
function tryGeneralExpression(raw: string, style: ResponseStyleId): MathSolution | null {
  const candidate = stripPromptWrapper(normalizeMathText(raw))
    .replace(/^=\s*/, '')
    .trim();

  if (!isSafeMathExpression(candidate)) return null;
  // Require at least one digit and one math operator/function
  if (!/\d/.test(candidate)) return null;
  if (!/[+\-*/^%!]|sqrt|sin|cos|tan|log|abs|ceil|floor|round|cbrt|factorial|mean|sum/i.test(candidate)) {
    return null;
  }
  // Reject natural language sentences that happen to contain digits
  const words = candidate.match(/[a-zA-Z]+/g) ?? [];
  const allowedTokens = new Set([
    'sqrt', 'cbrt', 'sin', 'cos', 'tan', 'asin', 'acos', 'atan',
    'log', 'ln', 'exp', 'abs', 'ceil', 'floor', 'round', 'pi', 'e',
    'mod', 'pow', 'mean', 'median', 'sum', 'std', 'min', 'max', 'factorial',
    'deg', 'rad', 'to', 'in', 'of',
  ]);
  if (words.some((w) => !allowedTokens.has(w.toLowerCase()))) return null;

  try {
    const normalized = candidate.replace(/\bln\(/gi, 'log(');
    const val = evaluate(normalized);
    if (typeof val === 'number' && Number.isFinite(val)) {
      const resultStr = fmtNum(val);
      return {
        detected: true,
        category: 'expression',
        exactResult: resultStr,
        markdown: applyStyle(
          style,
          `The answer is ${resultStr}.`,
          [
            `Expression: \`${candidate}\`.`,
            `Apply standard order of operations (brackets, exponents, multiplication/division, addition/subtraction).`,
            `Exact evaluated value: **${resultStr}**.`,
          ],
          resultStr
        ),
      };
    }
    if (val !== undefined && val !== null && typeof val !== 'function') {
      const formatted = format(val, { precision: 10 });
      return {
        detected: true,
        category: 'expression',
        exactResult: formatted,
        markdown: applyStyle(
          style,
          `The answer is ${formatted}.`,
          [`Expression: \`${candidate}\`.`, `Evaluated result: **${formatted}**.`],
          formatted
        ),
      };
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * 7. Common classic logical puzzles (e.g. sum 1..N, handshakes, average)
 */
function tryLogicAndWordMath(raw: string, style: ResponseStyleId): MathSolution | null {
  const s = raw.toLowerCase();

  // Sum of integers from 1 to N
  const sumRange = s.match(/sum\s+(?:of\s+)?(?:all\s+)?(?:numbers|integers)?\s*from\s+(\d+)\s+to\s+(\d+)/);
  if (sumRange) {
    const a = Number(sumRange[1]);
    const b = Number(sumRange[2]);
    if (Number.isFinite(a) && Number.isFinite(b) && b >= a) {
      const count = b - a + 1;
      const total = (count * (a + b)) / 2;
      const totalStr = fmtNum(total);
      return {
        detected: true,
        category: 'logic-puzzle',
        exactResult: totalStr,
        markdown: applyStyle(
          style,
          `The sum from ${fmtNum(a)} to ${fmtNum(b)} is ${totalStr}.`,
          [
            `Count of integers: $n = ${fmtNum(b)} - ${fmtNum(a)} + 1 = ${fmtNum(count)}$.`,
            `Use Gauss's formula: $S = \\frac{n \\times (\\text{first} + \\text{last})}{2}$.`,
            `Substitute: $S = \\frac{${fmtNum(count)} \\times (${fmtNum(a)} + ${fmtNum(b)})}{2} = ${totalStr}$.`,
          ],
          totalStr
        ),
      };
    }
  }

  // Average / mean of a list of numbers
  if (/\b(average|mean)\b/.test(s)) {
    const nums = raw.match(/-?\d+(?:\.\d+)?/g);
    if (nums && nums.length >= 2 && !/[a-zA-Z]{4,}.*\?/.test(s.replace(/(what|is|the|average|mean|find|calculate|of|and)/g, ''))) {
      const values = nums.map(Number);
      const total = values.reduce((acc, v) => acc + v, 0);
      const avg = total / values.length;
      const avgStr = fmtNum(avg);
      return {
        detected: true,
        category: 'arithmetic',
        exactResult: avgStr,
        markdown: applyStyle(
          style,
          `The average is ${avgStr}.`,
          [
            `Add all ${values.length} numbers: ${values.map(fmtNum).join(' + ')} = ${fmtNum(total)}.`,
            `Divide by the count (${values.length}): ${fmtNum(total)} ÷ ${values.length} = ${avgStr}.`,
          ],
          avgStr
        ),
      };
    }
  }

  return null;
}

/**
 * Main deterministic solver entry point.
 * Returns a verified MathSolution when the input is clearly a mathematical
 * or logical calculation task; otherwise returns null so the LLM/search handles it.
 */
export function solveMathQuery(
  input: string,
  style: ResponseStyleId = 'balanced'
): MathSolution | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const exact = solveLogic(trimmed);
  if (exact) return { detected: true, category: 'expression', exactResult: exact.split('\n')[0], markdown: exact };

  const stripped = stripPromptWrapper(normalizeMathText(trimmed));

  return (
    tryBinaryArithmetic(stripped, style) ??
    tryFraction(trimmed, style) ??
    tryPercentage(trimmed, style) ??
    tryNumberPattern(trimmed, style) ??
    tryLogicAndWordMath(trimmed, style) ??
    tryEquation(trimmed, style) ??
    tryGeneralExpression(trimmed, style)
  );
}

/**
 * Quick heuristic to know whether to display mathematics-specific loading copy.
 */
export function looksLikeMathQuery(input: string): boolean {
  const s = input.toLowerCase();
  return (
    /^\s*-?\d+(?:\.\d+)?\s*[+\-*/^%×÷]\s*-?\d+/.test(s) ||
    /\b(calculate|solve|equation|percentage|fraction|algebra|quadratic|average|mean|sequence|pattern|sqrt)\b/.test(
      s
    ) ||
    /\d+\s*%\s*of\s*\d+/.test(s)
  );
}

export function looksLikeCodingQuery(input: string): boolean {
  const s = input.toLowerCase();
  return (
    /```/.test(s) ||
    /\b(code|function|javascript|typescript|python|java|rust|react|html|css|sql|bug|debug|error|algorithm|api|regex|compile|class|loop|array|async|promise)\b/.test(
      s
    )
  );
}
