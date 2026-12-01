import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDigitalAssetActionUrls,
  filterDigitalAssets,
  isPdfDigitalAsset,
  sanitizeDigitalAssetDownloadName,
  upgradeLegacySeedAsset,
  validateDigitalAssetExternalSource,
} from './digital-library.ts';
import type { DigitalAsset } from '../types/domain.ts';

const basePdfAsset: DigitalAsset = {
  id: 'asset-book-1',
  title: 'المرشد في التشريع المدرسي 2026',
  description: 'كتاب شامل بصيغة PDF.',
  targetRole: 'مدير مؤسسة تربوية',
  subject: 'التشريع المدرسي',
  fileType: 'PDF',
  storagePath: 'law-2026.pdf',
  sourceType: 'local',
  fileSizeBytes: 512000,
  pageCount: 24,
  accessPolicy: 'free',
  active: true,
  downloadCount: 5,
  createdAt: '2026-10-01T00:00:00.000Z',
};

test('isPdfDigitalAsset identifies local pdf, drive links, and non-pdf text files', () => {
  assert.equal(isPdfDigitalAsset(basePdfAsset), true);
  assert.equal(
    isPdfDigitalAsset({
      fileType: 'TXT',
      storagePath: 'notes.txt',
      sourceType: 'local',
    }),
    false,
  );
  assert.equal(
    isPdfDigitalAsset({
      fileType: 'PDF',
      sourceType: 'google_drive',
      externalUrl: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrSt/view',
    }),
    true,
  );
});

test('upgradeLegacySeedAsset converts legacy seed txt entries into PDF metadata', () => {
  const legacy: DigitalAsset = {
    id: 'asset-free-law-summary',
    title: 'ملخص مفتوح: المبادئ الأساسية في القانون التوجيهي للتربية الوطنية',
    description: 'مادة مجانية',
    targetRole: 'أستاذ التعليم الابتدائي',
    subject: 'التشريع المدرسي',
    fileType: 'TXT / مرجع قراءة',
    storagePath: 'free-law-summary.txt',
    accessPolicy: 'free',
    active: true,
    downloadCount: 0,
    createdAt: '2026-09-01T09:00:00.000Z',
  };

  const upgraded = upgradeLegacySeedAsset(legacy);
  assert.equal(upgraded.fileType, 'PDF');
  assert.equal(upgraded.storagePath, 'free-law-summary.pdf');
  assert.equal(upgraded.isPdf, true);
  assert.equal(upgraded.pageCount, 3);
});

test('sanitizeDigitalAssetDownloadName produces meaningful Arabic .pdf filename', () => {
  const fileName = sanitizeDigitalAssetDownloadName(
    'المرشد في: التشريع/المدرسي 2026',
    'asset-123.pdf',
    'PDF',
  );
  assert.equal(fileName, 'المرشد-في-التشريع-المدرسي-2026.pdf');
});

test('buildDigitalAssetActionUrls preserves inline mode and verified order params', () => {
  const freeUrls = buildDigitalAssetActionUrls('asset-free-1');
  assert.equal(freeUrls.inlineUrl, '/api/digital-assets/asset-free-1/download?disposition=inline');
  assert.equal(freeUrls.downloadUrl, '/api/digital-assets/asset-free-1/download');

  const paidUrls = buildDigitalAssetActionUrls('asset-paid-1', {
    orderRef: 'bt-2026-abc123',
    phone: '0550123456',
  });
  assert.match(paidUrls.inlineUrl, /disposition=inline/);
  assert.match(paidUrls.inlineUrl, /orderRef=BT-2026-ABC123/);
  assert.match(paidUrls.inlineUrl, /phone=0550123456/);
  assert.match(paidUrls.downloadUrl, /orderRef=BT-2026-ABC123/);
});

test('filterDigitalAssets filters by search, role, policy, and pdfOnly', () => {
  const txtAsset: DigitalAsset = {
    ...basePdfAsset,
    id: 'asset-txt-1',
    title: 'ملف نصي تجريبي',
    fileType: 'TXT',
    storagePath: 'sample.txt',
    isPdf: false,
    accessPolicy: 'paid_verified',
  };
  const items = [basePdfAsset, txtAsset];

  assert.equal(filterDigitalAssets(items, { policy: 'free' }).length, 1);
  assert.equal(filterDigitalAssets(items, { pdfOnly: true }).length, 1);
  assert.equal(filterDigitalAssets(items, { search: 'التشريع' }).length, 2);
  assert.equal(filterDigitalAssets(items, { search: 'غير موجود' }).length, 0);
});

test('validateDigitalAssetExternalSource validates google drive and rejects localhost URLs', () => {
  const validDrive = validateDigitalAssetExternalSource(
    'google_drive',
    'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrSt/view?usp=sharing',
  );
  assert.equal(validDrive.valid, true);

  const badUrl = validateDigitalAssetExternalSource(
    'external_url',
    'http://127.0.0.1:3000/secret.pdf',
  );
  assert.equal(badUrl.valid, false);
});
