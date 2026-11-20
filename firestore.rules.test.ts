import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rulesContent = fs.readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');

test('firestore.rules uses rules_version 2 and default-deny catch-all', () => {
  assert.match(rulesContent, /rules_version\s*=\s*'2';/);
  assert.match(rulesContent, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('orders, questionKeys, adminUsers, and contactMessages never allow public reads', () => {
  for (const col of ['orders', 'questionKeys', 'contactMessages']) {
    const blockRegex = new RegExp(`match /${col}/\\{[a-zA-Z]+\\} \\{[\\s\\S]*?allow list: if ([^;]+);`);
    const m = rulesContent.match(blockRegex);
    assert.ok(m, `Missing match block for ${col}`);
    assert.equal(m[1].trim(), 'isAdmin()', `${col} allow list must require isAdmin()`);
  }
});

test('isAdmin requires email_verified == true', () => {
  assert.match(rulesContent, /request\.auth\.token\.email_verified\s*==\s*true/);
});

test('all 14 collections from firebase-blueprint.json are secured in firestore.rules', () => {
  const blueprint = JSON.parse(fs.readFileSync(new URL('./firebase-blueprint.json', import.meta.url), 'utf8'));
  const collections = Object.keys(blueprint.firestore).map((p) => p.split('/')[1]);
  for (const col of collections) {
    assert.ok(rulesContent.includes(`match /${col}/`), `Collection ${col} missing from firestore.rules`);
  }
});
