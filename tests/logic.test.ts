import assert from 'node:assert/strict';
import { solveLogic } from '../src/services/logicEngine.ts';
import { matchPlatformKnowledge as match } from '../src/services/platformKnowledge.ts';

const has = (q: string, part: string) => assert.ok(solveLogic(q)?.includes(part), `${q} -> ${solveLogic(q)}`);
has('20% off 1500', '1,200');
has('LCM of 12 and 18', 'is 36');
has('hcf of 24 and 36', 'is 12');
has('Is 97 a prime number?', 'Yes');
has('is 91 prime', '7 × 13');
has('factorial of 6', '720');
has('simple interest on 10,000 at 8% for 2 years', '1,600');
has('Compound interest on 5000 at 10% for 2 years', '1,050');
assert.equal(solveLogic('what is the mean of democracy'), null);

for (const q of ['suggest a website name for my bakery', 'give me an app name for a food delivery startup',
  'താജ്മഹൽ ആരാണ് നിർമ്മിച്ചത്?', 'സുരക്ഷിതമായി ഡ്രൈവ് ചെയ്യുന്നത് എങ്ങനെ?', 'write python code to get your model name'])
  assert.equal(match(q, 'balanced', ''), null, q);
for (const q of ['platform name', 'what is this website', 'who made you', 'നിന്നെ ആരാണ് ഉണ്ടാക്കിയത്?'])
  assert.ok(match(q, 'balanced', ''), q);
const { correctSpelling: fix } = await import('../src/services/spelling.ts');
const { isGpuFailure } = await import('../src/services/gpuRecovery.ts');
assert.equal(fix('waht is the factoral of 6'), 'what is the factorial of 6');
assert.equal(fix('compund intrest on 5000 at 10% for 2 years'), 'compound interest on 5000 at 10% for 2 years');
for (const s of ['calculated averages', 'a sample of leather', 'developers']) assert.equal(fix(s), s);
has('can you tell me the LCM of 12 and 18', 'is 36');
assert.ok(isGpuFailure('failed to call OrtRun(). Device was lost before MapAsync completed'));
assert.ok(!isGpuFailure('Failed to fetch'));
console.log('✓ All logic & routing tests passed!');
