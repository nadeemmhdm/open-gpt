import assert from 'node:assert/strict';
import { solveMathQuery } from '../src/services/mathEngine.ts';

console.log('Running Open GPT Math & Logic Engine tests...');

// Arithmetic
{
  const res = solveMathQuery('3000 + 2000');
  assert.ok(res, 'Should detect 3000 + 2000');
  assert.equal(res.exactResult, '5,000');
  assert.ok(res.markdown.includes('The answer is 5,000.'));
  assert.ok(res.markdown.includes('Step-by-step:'));
}

{
  const res = solveMathQuery('1,250 * 4');
  assert.ok(res);
  assert.equal(res.exactResult, '5,000');
}

{
  const res = solveMathQuery('10 / 0');
  assert.ok(res);
  assert.ok(res.exactResult.toLowerCase().includes('undefined'));
}

// Percentages
{
  const res = solveMathQuery('What is 18% of 2,450?');
  assert.ok(res, 'Should detect percentage query');
  assert.equal(res.exactResult, '441');
}

{
  const res = solveMathQuery('Increase 200 by 15%');
  assert.ok(res);
  assert.equal(res.exactResult, '230');
}

{
  const res = solveMathQuery('What percent of 80 is 20?');
  assert.ok(res);
  assert.equal(res.exactResult, '25%');
}

// Fractions
{
  const res = solveMathQuery('3/4 + 2/5');
  assert.ok(res);
  assert.equal(res.exactResult, '23/20');
}

{
  const res = solveMathQuery('simplify 12/18');
  assert.ok(res);
  assert.equal(res.exactResult, '2/3');
}

// Algebra — Linear & Quadratic
{
  const res = solveMathQuery('2x + 5 = 15');
  assert.ok(res);
  assert.equal(res.exactResult, 'x = 5');
}

{
  const res = solveMathQuery('Solve x^2 - 5x + 6 = 0 step by step');
  assert.ok(res);
  assert.equal(res.exactResult, 'x = 2 or x = 3');
}

// Number patterns
{
  const res = solveMathQuery('Find the next number: 2, 6, 12, 20, 30, ?');
  assert.ok(res);
  assert.equal(res.exactResult, '42');
}

{
  const res = solveMathQuery('What is the next number in sequence 3, 6, 12, 24, ?');
  assert.ok(res);
  assert.equal(res.exactResult, '48');
}

{
  const res = solveMathQuery('Next number in pattern: 1, 1, 2, 3, 5, 8, ?');
  assert.ok(res);
  assert.equal(res.exactResult, '13');
}

// Word math / logic
{
  const res = solveMathQuery('sum of all numbers from 1 to 100');
  assert.ok(res);
  assert.equal(res.exactResult, '5,050');
}

{
  const res = solveMathQuery('average of 10, 20, 30, 40');
  assert.ok(res);
  assert.equal(res.exactResult, '25');
}

// Complex expressions
{
  const res = solveMathQuery('sqrt(144) + 2^5');
  assert.ok(res);
  assert.equal(res.exactResult, '44');
}

// Response style variation
{
  const direct = solveMathQuery('3000 + 2000', 'direct');
  assert.ok(direct);
  assert.equal(direct.markdown, '**The answer is 5,000.**');
}

// Non-math should return null
{
  assert.equal(solveMathQuery('Write a poem about rain in Kerala'), null);
  assert.equal(solveMathQuery('What is the capital of Kerala?'), null);
}

// Security: reject expression-injection / prototype / DoS payloads
{
  assert.equal(solveMathQuery('constructor.constructor("return 1")()'), null);
  assert.equal(solveMathQuery('__proto__ + 1'), null);
  assert.equal(solveMathQuery('prototype + 1'), null);
  assert.equal(solveMathQuery('import("fs")'), null);
  assert.equal(solveMathQuery('range(1, 999999999)'), null);
  assert.equal(solveMathQuery('x = constructor'), null);
}

console.log('✓ All math & logic tests passed!');
