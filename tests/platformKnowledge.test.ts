import assert from 'node:assert/strict';
import { matchPlatformKnowledge } from '../src/services/platformKnowledge.ts';
import { GREETING_TEMPLATES, RESPONSE_STYLES } from '../src/config/models.ts';

console.log('Running Open GPT Platform Knowledge, Name Separation & Greeting tests...');

// Critical regression fix: asking "you name" with displayName="Nadeem" must NEVER say "My name is Nadeem"
const aiNameQueries = [
  'you name',
  'your name',
  'ur name',
  'you name ?',
  'hi you name',
  "what's your name?",
  'what is your name',
  'tell me your name',
  'ai name',
  'bot name',
  'model name',
  'who are you',
  'are you nadeem',
  'നിങ്ങളുടെ പേര് എന്താണ്?',
];

for (const q of aiNameQueries) {
  const hit = matchPlatformKnowledge(q, 'balanced', 'Nadeem');
  assert.ok(hit, `Expected identity hit for "${q}"`);
  assert.equal(hit.category, 'identity', `Expected identity category for "${q}"`);
  assert.ok(hit.reply.includes('Open Lite'), `Reply for "${q}" should mention Open Lite`);
  assert.ok(hit.reply.includes('Open GPT'), `Reply for "${q}" should mention Open GPT`);
  assert.ok(!/my name is\s+\*{0,2}nadeem/i.test(hit.reply), `Must NEVER say AI name is Nadeem for "${q}"`);
  assert.ok(!/i am\s+\*{0,2}nadeem/i.test(hit.reply), `Must NEVER claim to be Nadeem for "${q}"`);
}

// Asking the user's OWN name returns the user's saved displayName
const myNameHit = matchPlatformKnowledge('what is my name?', 'friendly', 'Nadeem');
assert.ok(myNameHit && myNameHit.category === 'user-name');
assert.ok(myNameHit.reply.includes('Nadeem'));
assert.ok(myNameHit.reply.includes('Open Lite'));

// Developer & platform questions
const devHit = matchPlatformKnowledge('You developer name ?', 'balanced', 'Nadeem');
assert.ok(devHit && devHit.category === 'identity');
assert.ok(devHit.reply.includes('Open GPT'));
assert.ok(devHit.reply.includes('Open Lite'));
assert.ok(devHit.reply.includes('Nadeem'));
assert.ok(devHit.reply.includes('Open GPT** model'));

// Security, features, models, and help grounding
const secHit = matchPlatformKnowledge('is open gpt safe and encrypted?', 'professional', 'Nadeem');
assert.ok(secHit && secHit.category === 'security');
assert.ok(secHit.reply.includes('AES-GCM'));
assert.ok(secHit.reply.includes('30-day'));

const featHit = matchPlatformKnowledge('what can you do?', 'friendly', 'Nadeem');
assert.ok(featHit && featHit.category === 'features');
assert.ok(featHit.reply.includes('Friendly'));
assert.ok(featHit.reply.includes('Professional'));

const modelHit = matchPlatformKnowledge('which models are available?', 'balanced', 'Nadeem');
assert.ok(modelHit && modelHit.category === 'models');
assert.ok(modelHit.reply.includes('Open Lite Pro'));
assert.ok(modelHit.reply.includes('Open Lite Classic'));
assert.ok(modelHit.reply.includes('Open Lite Compact'));
assert.ok(modelHit.reply.includes('Open Lite Nano'));
assert.ok(modelHit.reply.includes('36T tokens'));
assert.ok(!/Open Nano|Gemma Mini|Qwen Classic/.test(modelHit.reply), 'Must use Open Lite model names');

const modelDirectHit = matchPlatformKnowledge('which models are available?', 'direct', 'Nadeem');
assert.ok(modelDirectHit && modelDirectHit.reply.includes('Open Lite Nano'));
assert.ok(!/Open Nano|Gemma Mini|Qwen Classic/.test(modelDirectHit.reply), 'Direct reply must use Open Lite model names');

const helpHit = matchPlatformKnowledge('keyboard shortcuts', 'balanced', 'Nadeem');
assert.ok(helpHit && helpHit.category === 'help');
assert.ok(helpHit.reply.includes('Ctrl+K'));

// Standalone greetings & styles
const greetFriendly = matchPlatformKnowledge('hi', 'friendly', 'Nadeem');
assert.ok(greetFriendly && greetFriendly.category === 'greeting');
assert.ok(greetFriendly.reply.includes('Nadeem'));

const greetPro = matchPlatformKnowledge('good morning', 'professional', 'Nadeem');
assert.ok(greetPro && greetPro.category === 'greeting');
assert.ok(greetPro.reply.includes('Good morning'));

const greetMl = matchPlatformKnowledge('നമസ്കാരം', 'balanced', 'Nadeem');
assert.ok(greetMl && greetMl.category === 'greeting');
assert.ok(greetMl.reply.includes('Nadeem'));
assert.ok(greetMl.reply.includes('നമസ്കാരം') || greetMl.reply.includes('ഹായ്'));

const thanksHit = matchPlatformKnowledge('thank you so much!', 'friendly', 'Nadeem');
assert.ok(thanksHit && thanksHit.category === 'gratitude');

// Casual Manglish & small talk (from smallTalk.ts)
for (const phrase of ['sugamano', 'enthund vishesham', 'adipoli', 'ok bro', 'wyd', 'happy new year']) {
  const hit = matchPlatformKnowledge(phrase, 'balanced', 'Nadeem');
  assert.ok(hit && hit.category === 'greeting', `Expected smallTalk match for "${phrase}"`);
}
assert.equal(matchPlatformKnowledge('ok write a poem about rain', 'balanced', 'Nadeem'), null);
assert.equal(matchPlatformKnowledge('nice python sort algorithm', 'balanced', 'Nadeem'), null);

// Must NOT hijack normal LLM prompts
const nonPlatformQueries = [
  'hi write a python function to add two numbers',
  'what is a variable name in javascript',
  'model of iphone 15 pro',
  'software developer roadmap 2026',
  'name 5 fruits',
  'explain photosynthesis',
];

for (const q of nonPlatformQueries) {
  const hit = matchPlatformKnowledge(q, 'balanced', 'Nadeem');
  assert.equal(hit, null, `Should NOT hijack non-platform query: "${q}"`);
}

// Verify expanded styles & greetings
const styleIds = new Set(RESPONSE_STYLES.map((s) => s.id));
assert.ok(styleIds.has('friendly'), 'Friendly style must exist');
assert.ok(styleIds.has('professional'), 'Professional style must exist');
assert.equal(RESPONSE_STYLES.length, 8, 'Expected 8 response styles');
assert.ok(GREETING_TEMPLATES.length >= 16, 'Expected expanded greeting templates');

console.log('✓ All platform knowledge, name separation & greeting tests passed!');
