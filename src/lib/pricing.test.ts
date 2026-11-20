import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateTrustedOrderTotals } from './pricing';
import { buildDefaultWilayas } from '../data/algeria-wilayas';
import type { DeliveryConfig, Product, Promotion } from '../types/domain';

const deliveryConfig: DeliveryConfig = {
  enabled: true,
  temporaryPauseMessage: '',
  defaultNote: 'توصيل لجميع الولايات',
  wilayas: buildDefaultWilayas(),
};

const sampleProducts: Product[] = [
  {
    id: 'book-phys',
    title: 'دليل التحضير لمسابقة الأساتذة',
    slug: 'teachers-exam-guide',
    description: 'دليل شامل',
    shortDescription: 'دليل شامل',
    coverImage: '/img.jpg',
    gallery: [],
    categoryId: 'cat-1',
    targetRole: 'أستاذ التعليم الابتدائي',
    examType: 'مسابقة توظيف الأساتذة',
    format: 'physical',
    price: 2000,
    stockQuantity: 5,
    availability: 'low_stock',
    edition: '2026',
    pageCount: 320,
    isPublished: true,
    isFeatured: true,
    salesCount: 0,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'book-dig',
    title: 'ملخص التشريع المدرسي PDF',
    slug: 'school-law-pdf',
    description: 'نسخة رقمية',
    shortDescription: 'نسخة رقمية',
    coverImage: '/img.jpg',
    gallery: [],
    categoryId: 'cat-1',
    targetRole: 'مدير مؤسسة تربوية',
    examType: 'التشريع المدرسي والتسيير',
    format: 'digital',
    price: 1000,
    stockQuantity: 999,
    availability: 'digital_instant',
    edition: '2026',
    pageCount: 120,
    digitalAssetId: 'asset-paid-1',
    isPublished: true,
    isFeatured: false,
    salesCount: 0,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
];

test('computes server-authoritative totals with promotion and wilaya delivery fee', () => {
  const promos: Promotion[] = [
    {
      id: 'promo-1',
      title: 'خصم 10%',
      productIds: ['book-phys'],
      discountType: 'percentage',
      discountValue: 10,
      active: true,
    },
  ];

  const result = calculateTrustedOrderTotals({
    requestedItems: [{ productId: 'book-phys', quantity: 2 }],
    catalogProducts: sampleProducts,
    activePromotions: promos,
    deliveryConfig,
    wilayaCode: '16',
    deliveryType: 'home',
  });

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.data.subtotal, 3600);
    assert.equal(result.data.discountAmount, 400);
    assert.equal(result.data.deliveryFee, 450);
    assert.equal(result.data.totalAmount, 4050);
  }
});

test('digital-only order has 0 delivery fee', () => {
  const result = calculateTrustedOrderTotals({
    requestedItems: [{ productId: 'book-dig', quantity: 1 }],
    catalogProducts: sampleProducts,
    activePromotions: [],
    deliveryConfig,
    wilayaCode: '11',
    deliveryType: 'home',
  });

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.data.deliveryFee, 0);
    assert.equal(result.data.totalAmount, 1000);
    assert.equal(result.data.requiresPhysicalDelivery, false);
  }
});

test('rejects order when requested quantity exceeds stock minus active reservations', () => {
  const result = calculateTrustedOrderTotals({
    requestedItems: [{ productId: 'book-phys', quantity: 4 }],
    catalogProducts: sampleProducts,
    activePromotions: [],
    deliveryConfig,
    wilayaCode: '16',
    deliveryType: 'stop_desk',
    reservedStockByProductId: { 'book-phys': 2 },
  });

  assert.equal(result.ok, false);
});

test('aggregates duplicate product lines and applies stop_desk delivery fee', () => {
  const result = calculateTrustedOrderTotals({
    requestedItems: [
      { productId: 'book-phys', quantity: 3 },
      { productId: 'book-phys', quantity: 3 },
    ],
    catalogProducts: sampleProducts,
    activePromotions: [],
    deliveryConfig,
    wilayaCode: '31',
    deliveryType: 'stop_desk',
  });

  // Total requested = 6 > stock 5 -> must reject
  assert.equal(result.ok, false);

  const okResult = calculateTrustedOrderTotals({
    requestedItems: [
      { productId: 'book-phys', quantity: 1 },
      { productId: 'book-dig', quantity: 1 },
    ],
    catalogProducts: sampleProducts,
    activePromotions: [],
    deliveryConfig,
    wilayaCode: '31',
    deliveryType: 'stop_desk',
  });

  assert.equal(okResult.ok, true);
  if (okResult.ok) {
    assert.equal(okResult.data.requiresPhysicalDelivery, true);
    assert.equal(okResult.data.hasDigitalItems, true);
    assert.equal(okResult.data.subtotal, 3000);
    assert.equal(okResult.data.deliveryFee, 450);
    assert.equal(okResult.data.totalAmount, 3450);
  }
});
