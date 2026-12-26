import assert from 'node:assert/strict';
import { sanitizePlainText, sanitizeUrl } from '../src/services/sanitizer.ts';
import { VERIFIED_SITES, extractSafeUrls, findRequestedWebsiteLink } from '../src/services/linkDirectory.ts';

console.log('Running Open GPT Security & Link Integrity tests...');

// URL sanitization tests
assert.equal(sanitizeUrl('https://chatgpt.com/'), 'https://chatgpt.com/');
assert.equal(sanitizeUrl('http://example.com'), 'http://example.com/');
assert.equal(sanitizeUrl('javascript:alert(1)'), null, 'Must block javascript: URLs');
assert.equal(sanitizeUrl('data:text/html,<script>alert(1)</script>'), null, 'Must block data: URLs');
assert.equal(sanitizeUrl('vbscript:msgbox(1)'), null, 'Must block vbscript: URLs');
assert.equal(sanitizeUrl('file:///etc/passwd'), null, 'Must block file: URLs');
assert.equal(sanitizeUrl('https://user:pass@evil.com/'), null, 'Must block credential-in-URL phishing');
assert.equal(sanitizeUrl('https://example.com/\r\nInjected: header'), null, 'Must block control chars in URL');

// Plain text XSS stripping
assert.equal(sanitizePlainText('<script>alert(1)</script>Hello'), 'Hello');
assert.equal(sanitizePlainText('<img src=x onerror=alert(1)>Safe'), 'Safe');
assert.equal(sanitizePlainText('<b>Name</b>'), 'Name');

// Verified directory integrity: every single URL must be safe HTTPS
for (const site of VERIFIED_SITES) {
  const safe = sanitizeUrl(site.url);
  assert.ok(safe && safe.startsWith('https://'), `Invalid or non-HTTPS URL for ${site.name}: ${site.url}`);
}

// Link request detection
const chatgptHit = findRequestedWebsiteLink('send chatgpt link');
assert.ok(chatgptHit, 'Should detect ChatGPT link request');
assert.equal(chatgptHit.site.url, 'https://chatgpt.com/');

const ytHit = findRequestedWebsiteLink('give me youtube website');
assert.ok(ytHit, 'Should detect YouTube link request');
assert.equal(ytHit.site.url, 'https://www.youtube.com/');

const nonLink = findRequestedWebsiteLink('how does photosynthesis work');
assert.equal(nonLink, null, 'Should not match non-link queries');

// Safe URL extraction
const extracted = extractSafeUrls('Check https://github.com/ and javascript:alert(1) and https://ai.qezvo.in/.');
assert.deepEqual(extracted, ['https://github.com/', 'https://ai.qezvo.in/']);

console.log('✓ All security & link integrity tests passed!');
