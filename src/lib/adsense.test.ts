import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canRenderAdSenseSlot,
  isValidAdSenseClientId,
  isValidAdSenseSlotId,
  normalizeAdSenseClientId,
  normalizeAdSenseConfig,
  shouldRenderAdSenseOnRoute,
  validateAdSenseConfig,
} from './adsense.ts';

test('normalizes pub- IDs to ca-pub- lowercase and validates format', () => {
  assert.equal(normalizeAdSenseClientId('  pub-1234567890123456  '), 'ca-pub-1234567890123456');
  assert.equal(normalizeAdSenseClientId('CA-PUB-9876543210987654'), 'ca-pub-9876543210987654');
  assert.equal(isValidAdSenseClientId('ca-pub-1234567890123456'), true);
  assert.equal(isValidAdSenseClientId('pub-1234567890123456'), true);
  assert.equal(isValidAdSenseClientId('invalid-id'), false);
  assert.equal(isValidAdSenseClientId(''), false);
});

test('validates numeric AdSense slot IDs', () => {
  assert.equal(isValidAdSenseSlotId('1234567890'), true);
  assert.equal(isValidAdSenseSlotId(' 98765432 '), true);
  assert.equal(isValidAdSenseSlotId('123'), false);
  assert.equal(isValidAdSenseSlotId('abc123456'), false);
});

test('validateAdSenseConfig allows disabled config without IDs and enforces valid IDs when active', () => {
  const disabledResult = validateAdSenseConfig({ enabled: false, clientId: '' });
  assert.equal(disabledResult.valid, true);

  const missingClient = validateAdSenseConfig({
    enabled: true,
    clientId: '',
    bottomAd: { enabled: true, slotId: '1234567890', format: 'horizontal' },
  });
  assert.equal(missingClient.valid, false);

  const missingSlot = validateAdSenseConfig({
    enabled: true,
    clientId: 'ca-pub-1234567890123456',
    testMode: false,
    sidebarAd: { enabled: true, slotId: '', format: 'vertical', position: 'left' },
  });
  assert.equal(missingSlot.valid, false);

  const validLive = validateAdSenseConfig({
    enabled: true,
    clientId: 'pub-1234567890123456',
    testMode: false,
    bottomAd: { enabled: true, slotId: '1122334455', format: 'horizontal' },
    sidebarAd: { enabled: true, slotId: '6677889900', format: 'vertical', position: 'right' },
  });
  assert.equal(validLive.valid, true);
  if (validLive.valid) {
    assert.equal(validLive.normalized.clientId, 'ca-pub-1234567890123456');
    assert.equal(validLive.normalized.sidebarAd.position, 'right');
  }
});

test('shouldRenderAdSenseOnRoute suppresses ads on checkout, cart, order-success, and admin routes', () => {
  assert.equal(shouldRenderAdSenseOnRoute('/'), true);
  assert.equal(shouldRenderAdSenseOnRoute('/books'), true);
  assert.equal(shouldRenderAdSenseOnRoute('/books/alqaed-modir-2016-2024'), true);
  assert.equal(shouldRenderAdSenseOnRoute('/articles/new-update'), true);
  assert.equal(shouldRenderAdSenseOnRoute('/cart'), false);
  assert.equal(shouldRenderAdSenseOnRoute('/checkout'), false);
  assert.equal(shouldRenderAdSenseOnRoute('/order-success/BT-2026-ABC'), false);
  assert.equal(shouldRenderAdSenseOnRoute('/track-order'), false);
  assert.equal(shouldRenderAdSenseOnRoute('/admin/settings'), false);
});

test('canRenderAdSenseSlot requires valid client/slot unless testMode preview is active', () => {
  const testOnlyConfig = normalizeAdSenseConfig({
    enabled: true,
    clientId: 'ca-pub-1234567890123456',
    testMode: true,
    bottomAd: { enabled: true, slotId: '', format: 'horizontal' },
    sidebarAd: { enabled: false, slotId: '', format: 'vertical', position: 'left' },
  });
  assert.equal(canRenderAdSenseSlot(testOnlyConfig, testOnlyConfig.bottomAd), true);
  assert.equal(canRenderAdSenseSlot(testOnlyConfig, testOnlyConfig.sidebarAd), false);

  const liveIncomplete = normalizeAdSenseConfig({
    enabled: true,
    clientId: 'ca-pub-1234567890123456',
    testMode: false,
    bottomAd: { enabled: true, slotId: '', format: 'horizontal' },
  });
  assert.equal(canRenderAdSenseSlot(liveIncomplete, liveIncomplete.bottomAd), false);
});
