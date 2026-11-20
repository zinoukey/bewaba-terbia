import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_CATEGORIES, SEED_PRODUCTS } from '../data/seed-catalog.ts';
import { isValidAlgerianPhone, isValidDocumentId, isValidSlug, validateCheckoutInput } from './validation.ts';

test('accepts valid Algerian mobile and landline formats', () => {
  assert.equal(isValidAlgerianPhone('0550123456'), true);
  assert.equal(isValidAlgerianPhone('0661-99-88-77'), true);
  assert.equal(isValidAlgerianPhone('+213770112233'), true);
  assert.equal(isValidAlgerianPhone('021456789'), true);
});

test('rejects invalid phone numbers', () => {
  assert.equal(isValidAlgerianPhone('05501234'), false);
  assert.equal(isValidAlgerianPhone('0999123456'), false);
  assert.equal(isValidAlgerianPhone('abc'), false);
});

test('validates complete checkout input and rejects missing fields', () => {
  const validResult = validateCheckoutInput({
    customerName: 'عبد الرحمان بن عمر',
    phoneNumber: '0550123456',
    wilayaCode: '16',
    commune: 'الجزائر الوسطى',
    deliveryAddress: 'حي ديدوش مراد رقم 14',
    deliveryType: 'home',
    paymentMethod: 'cash_on_delivery',
    items: [{ productId: 'prod-1', quantity: 2 }],
  });
  assert.equal(validResult.valid, true);

  const invalidResult = validateCheckoutInput({
    customerName: 'أ',
    phoneNumber: '123',
    wilayaCode: '',
    commune: '',
    deliveryAddress: '',
    items: [],
  });
  assert.equal(invalidResult.valid, false);
  assert.ok(invalidResult.errors.customerName);
  assert.ok(invalidResult.errors.phoneNumber);
  assert.ok(invalidResult.errors.wilayaCode);
  assert.ok(invalidResult.errors.items);
});

test('default seed categories include مسابقات التوظيف and مسابقات الترقية with valid Firestore IDs and slugs', () => {
  const names = SEED_CATEGORIES.map((c) => c.name);
  assert.ok(names.includes('مسابقات التوظيف'));
  assert.ok(names.includes('مسابقات الترقية'));
  for (const cat of SEED_CATEGORIES) {
    assert.equal(isValidDocumentId(cat.id), true);
    assert.equal(isValidSlug(cat.slug), true);
    assert.ok(cat.name.length >= 2);
  }
});

test('seed catalog includes all 5 uploaded books with valid IDs, slugs, and local cover asset paths', () => {
  const expectedIds = [
    'prod-alqaed-modir-2016-2024',
    'prod-alqaed-modir-primaire',
    'prod-dalil-morabi-moutakhasis',
    'prod-dalil-mouchrif-tarbia',
    'prod-almerchad-moustachar-tawjih',
  ];
  const categoryIds = new Set(SEED_CATEGORIES.map((c) => c.id));
  for (const expectedId of expectedIds) {
    const product = SEED_PRODUCTS.find((p) => p.id === expectedId);
    assert.ok(product, `Expected product ${expectedId} in SEED_PRODUCTS`);
    assert.equal(isValidDocumentId(product.id), true);
    assert.equal(isValidSlug(product.slug), true);
    assert.equal(product.isFeatured, true);
    assert.equal(product.isPublished, true);
    assert.ok(categoryIds.has(product.categoryId));
    assert.ok(product.coverImage.startsWith('/assets/aistudio/'));
    assert.ok(product.coverImage.length <= 600);
  }
});
