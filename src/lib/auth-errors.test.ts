import assert from 'node:assert/strict';
import test from 'node:test';
import { mapFirebaseAuthError } from './auth-errors.ts';

test('maps popup-blocked with new-tab suggestion', () => {
  const res = mapFirebaseAuthError({ code: 'auth/popup-blocked' }, 'example.run.app');
  assert.equal(res.code, 'auth/popup-blocked');
  assert.equal(res.suggestNewTab, true);
  assert.equal(res.suggestAuthorizedDomain, false);
  assert.ok(res.message.includes('النافذة المنبثقة'));
});

test('maps unauthorized-domain with hostname and authorized domain flag', () => {
  const res = mapFirebaseAuthError(
    { message: 'Firebase: Error (auth/unauthorized-domain).' },
    'ais-dev-example.run.app',
  );
  assert.equal(res.code, 'auth/unauthorized-domain');
  assert.equal(res.suggestAuthorizedDomain, true);
  assert.equal(res.suggestNewTab, true);
  assert.ok(res.message.includes('ais-dev-example.run.app'));
});

test('maps popup-closed-by-user without suggesting new tab or domain fix', () => {
  const res = mapFirebaseAuthError({ code: 'auth/popup-closed-by-user' });
  assert.equal(res.suggestNewTab, false);
  assert.equal(res.suggestAuthorizedDomain, false);
});

test('handles unknown errors gracefully and retains detected code if present', () => {
  const res = mapFirebaseAuthError(new Error('Something failed'));
  assert.equal(res.code, undefined);
  assert.ok(res.message.includes('Google'));
});
