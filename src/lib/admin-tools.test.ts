import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOrdersCsv,
  buildShippingLabelHtml,
  canAccessAdminSection,
  computeCodCollectionAmount,
  escapeCsvCell,
  normalizeAdminPermissions,
  validateAdminUserInput,
} from './admin-tools.ts';
import type { Order } from '../types/domain.ts';

const sampleOrder: Order = {
  id: 'BT-2026-XYZ123',
  orderReference: 'BT-2026-XYZ123',
  customerName: 'كريم بن علي',
  phoneNumber: '0550123456',
  wilaya: 'الجزائر',
  wilayaCode: '16',
  commune: 'الجزائر الوسطى',
  deliveryAddress: 'شارع ديدوش مراد رقم 12',
  items: [
    {
      productId: 'prod-1',
      title: 'دليل التشريع المدرسي',
      slug: 'guide-1',
      format: 'physical',
      unitPrice: 1800,
      originalUnitPrice: 1800,
      quantity: 2,
      lineTotal: 3600,
    },
  ],
  subtotal: 3600,
  deliveryFee: 500,
  discountAmount: 0,
  totalAmount: 4100,
  paymentMethod: 'cash_on_delivery',
  paymentStatus: 'pending',
  orderStatus: 'confirmed',
  statusHistory: [],
  customerNotes: 'الاتصال قبل التسليم',
  createdAt: '2026-11-19T08:00:00Z',
  updatedAt: '2026-11-19T08:00:00Z',
};

test('escapeCsvCell escapes quotes and neutralizes spreadsheet formula injection', () => {
  assert.equal(escapeCsvCell('hello "world"'), '"hello ""world"""');
  assert.equal(escapeCsvCell('=CMD("calc")'), '"\'=CMD(""calc"")"');
  assert.equal(escapeCsvCell(4100), '"4100"');
});

test('buildOrdersCsv includes UTF-8 BOM, headers, and order rows', () => {
  const csv = buildOrdersCsv([sampleOrder]);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('BT-2026-XYZ123'));
  assert.ok(csv.includes('كريم بن علي'));
  assert.ok(csv.includes('دليل التشريع المدرسي (×2)'));
  assert.ok(csv.includes('"4100"'));
});

test('computeCodCollectionAmount handles COD, paid, and cancelled orders accurately', () => {
  assert.equal(computeCodCollectionAmount(sampleOrder), 4100);
  assert.equal(computeCodCollectionAmount({ ...sampleOrder, paymentStatus: 'paid' }), 0);
  assert.equal(computeCodCollectionAmount({ ...sampleOrder, orderStatus: 'cancelled' }), 0);
});

test('buildShippingLabelHtml escapes customer-provided HTML safely', () => {
  const html = buildShippingLabelHtml({
    ...sampleOrder,
    customerName: '<script>alert(1)</script>',
  });
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.includes('BT-2026-XYZ123'));
  assert.ok(html.includes('4'));
});

test('validateAdminUserInput and role permission checks enforce constraints', () => {
  assert.equal(
    validateAdminUserInput({ uid: 'abcUID_123', email: 'editor@bewabatarbia.dz', role: 'editor' }).valid,
    true,
  );
  assert.equal(
    validateAdminUserInput({ uid: 'bad uid!', email: 'editor@bewabatarbia.dz', role: 'editor' }).valid,
    false,
  );
  assert.equal(
    validateAdminUserInput({ uid: 'abcUID_123', email: 'not-an-email', role: 'editor' }).valid,
    false,
  );

  assert.equal(canAccessAdminSection('super_admin', ['*'], 'users'), true);
  assert.equal(canAccessAdminSection('editor', undefined, 'articles'), true);
  assert.equal(canAccessAdminSection('editor', undefined, 'users'), false);
  assert.equal(canAccessAdminSection('order_manager', undefined, 'orders'), true);
  assert.equal(canAccessAdminSection('order_manager', undefined, 'exam_documents'), false);
  assert.deepEqual(normalizeAdminPermissions('super_admin', ['orders']), ['*']);
});
