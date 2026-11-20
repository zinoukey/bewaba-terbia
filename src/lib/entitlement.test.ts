import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyDigitalAssetEntitlement } from './entitlement.ts';
import type { DigitalAsset, Order } from '../types/domain.ts';

const freeAsset: DigitalAsset = {
  id: 'asset-free-1',
  title: 'ملخص مجاني',
  description: 'وصف',
  targetRole: 'أستاذ التعليم الابتدائي',
  subject: 'التشريع المدرسي',
  fileType: 'TXT',
  storagePath: 'free.txt',
  accessPolicy: 'free',
  active: true,
  downloadCount: 0,
  createdAt: '2026-09-01T00:00:00Z',
};

const paidAsset: DigitalAsset = {
  id: 'asset-paid-1',
  productId: 'prod-dig-1',
  title: 'حقيبة مدفوعة',
  description: 'وصف',
  targetRole: 'مدير مؤسسة تربوية',
  subject: 'التشريع المدرسي',
  fileType: 'PDF',
  storagePath: 'paid.pdf',
  accessPolicy: 'paid_verified',
  active: true,
  downloadCount: 0,
  createdAt: '2026-09-01T00:00:00Z',
};

const baseOrder: Order = {
  id: 'BT-2026-ABCDEF',
  orderReference: 'BT-2026-ABCDEF',
  customerName: 'أمين بن صالح',
  phoneNumber: '0550123456',
  wilaya: 'الجزائر',
  wilayaCode: '16',
  commune: 'الجزائر الوسطى',
  deliveryAddress: 'تسليم رقمي',
  items: [
    {
      productId: 'prod-dig-1',
      title: 'حقيبة مدفوعة',
      slug: 'paid-pack',
      format: 'digital',
      unitPrice: 950,
      originalUnitPrice: 950,
      quantity: 1,
      lineTotal: 950,
      digitalAssetId: 'asset-paid-1',
      digitalFulfilled: false,
    },
  ],
  subtotal: 950,
  deliveryFee: 0,
  discountAmount: 0,
  totalAmount: 950,
  paymentMethod: 'admin_verified_transfer',
  paymentStatus: 'pending',
  orderStatus: 'new',
  statusHistory: [],
  createdAt: '2026-09-01T00:00:00Z',
  updatedAt: '2026-09-01T00:00:00Z',
};

test('allows free active asset download without order', () => {
  const res = verifyDigitalAssetEntitlement({ asset: freeAsset });
  assert.equal(res.allowed, true);
});

test('denies inactive asset with 404 status', () => {
  const res = verifyDigitalAssetEntitlement({ asset: { ...freeAsset, active: false } });
  assert.equal(res.allowed, false);
  if (!res.allowed) assert.equal(res.status, 404);
});

test('denies paid asset when unauthenticated / missing order', () => {
  const res = verifyDigitalAssetEntitlement({ asset: paidAsset });
  assert.equal(res.allowed, false);
  if (!res.allowed) assert.equal(res.status, 403);
});

test('denies paid asset when identity (phone/token) does not match', () => {
  const res = verifyDigitalAssetEntitlement({
    asset: paidAsset,
    order: { ...baseOrder, paymentStatus: 'paid' },
    identityMatched: false,
  });
  assert.equal(res.allowed, false);
  if (!res.allowed) assert.equal(res.status, 403);
});

test('denies paid asset when payment is still pending or refunded', () => {
  const pendingRes = verifyDigitalAssetEntitlement({
    asset: paidAsset,
    order: { ...baseOrder, paymentStatus: 'pending' },
    identityMatched: true,
  });
  assert.equal(pendingRes.allowed, false);

  const refundedRes = verifyDigitalAssetEntitlement({
    asset: paidAsset,
    order: { ...baseOrder, paymentStatus: 'refunded' },
    identityMatched: true,
  });
  assert.equal(refundedRes.allowed, false);
});

test('denies paid asset when order is cancelled even if previously paid', () => {
  const res = verifyDigitalAssetEntitlement({
    asset: paidAsset,
    order: { ...baseOrder, paymentStatus: 'paid', orderStatus: 'cancelled' },
    identityMatched: true,
  });
  assert.equal(res.allowed, false);
});

test('denies paid asset when verified order only bought a different product', () => {
  const res = verifyDigitalAssetEntitlement({
    asset: { ...paidAsset, id: 'asset-other', productId: 'prod-other' },
    order: { ...baseOrder, paymentStatus: 'verified' },
    identityMatched: true,
  });
  assert.equal(res.allowed, false);
});

test('grants paid asset when identity matches, payment verified/paid, order active, and asset owned', () => {
  const res = verifyDigitalAssetEntitlement({
    asset: paidAsset,
    order: { ...baseOrder, paymentStatus: 'paid', orderStatus: 'confirmed' },
    identityMatched: true,
  });
  assert.equal(res.allowed, true);
  if (res.allowed) assert.equal(res.reason, 'paid_verified');
});

test('grants active asset to authenticated admin', () => {
  const res = verifyDigitalAssetEntitlement({ asset: paidAsset, isAdmin: true });
  assert.equal(res.allowed, true);
  if (res.allowed) assert.equal(res.reason, 'admin');
});
