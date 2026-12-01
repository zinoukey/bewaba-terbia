import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractGoogleDriveFileId,
  filterExamDocuments,
  findRelatedExamDocuments,
  formatFileSizeAr,
  hasModelAnswer,
  isSafeExternalHttpUrl,
  resolveExamAttachmentLinks,
  sanitizeDownloadFileName,
  validateExamDocumentInput,
} from './exam-documents.ts';
import type { ExamDocument } from '../types/domain.ts';

const SAMPLE_DOCS: ExamDocument[] = [
  {
    id: 'doc-bac-math-2025',
    title: 'موضوع بكالوريا الرياضيات شعبة العلوم التجريبية 2025',
    slug: 'bac-2025-math-sciences',
    description: 'امتحان شهادة البكالوريا مع الحل المفصل.',
    educationLevel: 'secondary',
    gradeLabel: 'الثالثة ثانوي — علوم تجريبية',
    subject: 'الرياضيات',
    academicYear: '2024/2025',
    term: 'annual',
    examType: 'official_exam',
    durationMinutes: 210,
    publishedDate: '2025-06-20',
    isPublished: true,
    downloadCount: 15,
    createdAt: '2025-06-20T10:00:00.000Z',
    updatedAt: '2025-06-20T10:00:00.000Z',
    attachments: [
      {
        id: 'att-q-1',
        title: 'موضوع الامتحان الرسمي',
        role: 'question_paper',
        sourceType: 'local',
        storagePath: 'bac-2025-math-sciences-sujet.pdf',
        fileName: 'bac-2025-math-sciences-sujet.pdf',
        fileSizeBytes: 231294,
        pageCount: 2,
        isAvailable: true,
      },
      {
        id: 'att-a-1',
        title: 'التصحيح النموذجي الرسمي',
        role: 'model_answer',
        sourceType: 'local',
        storagePath: 'bac-2025-math-sciences-corrige.pdf',
        fileName: 'bac-2025-math-sciences-corrige.pdf',
        fileSizeBytes: 229157,
        pageCount: 2,
        isAvailable: true,
      },
    ],
  },
  {
    id: 'doc-5ap-math-t2',
    title: 'اختبار الفصل الثاني في الرياضيات السنة الخامسة ابتدائي',
    slug: '5ap-math-t2-2026',
    description: 'نموذج اختبار الفصل الثاني.',
    educationLevel: 'primary',
    gradeLabel: 'السنة الخامسة ابتدائي',
    subject: 'الرياضيات',
    academicYear: '2025/2026',
    term: 'second',
    examType: 'examination',
    durationMinutes: 90,
    publishedDate: '2026-03-05',
    isPublished: true,
    downloadCount: 4,
    createdAt: '2026-03-05T10:00:00.000Z',
    updatedAt: '2026-03-05T10:00:00.000Z',
    attachments: [
      {
        id: 'att-q-2',
        title: 'موضوع الاختبار',
        role: 'question_paper',
        sourceType: 'local',
        storagePath: '5ap-math-t2-2026-sujet.pdf',
        fileName: '5ap-math-t2-2026-sujet.pdf',
        fileSizeBytes: 225122,
        pageCount: 2,
        isAvailable: true,
      },
    ],
  },
  {
    id: 'doc-draft-hidden',
    title: 'مسودة غير منشورة',
    slug: 'draft-hidden',
    description: 'مسودة',
    educationLevel: 'middle',
    gradeLabel: 'الثانية متوسط',
    subject: 'الرياضيات',
    academicYear: '2025/2026',
    term: 'first',
    examType: 'test',
    publishedDate: '2026-01-10',
    isPublished: false,
    downloadCount: 0,
    createdAt: '2026-01-10T10:00:00.000Z',
    updatedAt: '2026-01-10T10:00:00.000Z',
    attachments: [
      {
        id: 'att-q-3',
        title: 'موضوع الفرض',
        role: 'question_paper',
        sourceType: 'local',
        storagePath: 'draft.pdf',
        fileName: 'draft.pdf',
        isAvailable: true,
      },
    ],
  },
];

test('formatFileSizeAr formats bytes, KB, and MB cleanly', () => {
  assert.equal(formatFileSizeAr(0), 'حجم غير محدد');
  assert.equal(formatFileSizeAr(512), '512 بايت');
  assert.equal(formatFileSizeAr(231294), '226 ك.ب');
  assert.equal(formatFileSizeAr(2.5 * 1024 * 1024), '2.50 م.ب');
});

test('extractGoogleDriveFileId extracts IDs from standard share links and rejects non-Drive URLs', () => {
  assert.equal(
    extractGoogleDriveFileId('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view?usp=sharing'),
    '1AbCdEfGhIjKlMnOpQrStUvWxYz',
  );
  assert.equal(
    extractGoogleDriveFileId('https://drive.google.com/open?id=1AbCdEfGhIjKlMnOpQrStUvWxYz'),
    '1AbCdEfGhIjKlMnOpQrStUvWxYz',
  );
  assert.equal(extractGoogleDriveFileId('https://evil.example.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz'), null);
});

test('isSafeExternalHttpUrl rejects loopback, private IPs, metadata endpoints, and non-HTTP protocols', () => {
  assert.equal(isSafeExternalHttpUrl('https://education.example.dz/exams/math.pdf'), true);
  assert.equal(isSafeExternalHttpUrl('http://127.0.0.1:3000/secret.pdf'), false);
  assert.equal(isSafeExternalHttpUrl('http://169.254.169.254/latest/meta-data'), false);
  assert.equal(isSafeExternalHttpUrl('http://192.168.1.50/internal.pdf'), false);
  assert.equal(isSafeExternalHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeExternalHttpUrl('file:///etc/passwd'), false);
});

test('resolveExamAttachmentLinks generates safe endpoints for local, Drive, and unavailable files', () => {
  const localLinks = resolveExamAttachmentLinks('doc-1', {
    id: 'att-1',
    sourceType: 'local',
    storagePath: 'exam.pdf',
    isAvailable: true,
  });
  assert.equal(localLinks.isAvailable, true);
  assert.equal(localLinks.previewEndpoint, '/api/exam-documents/doc-1/pdf/att-1?mode=preview');
  assert.equal(localLinks.downloadEndpoint, '/api/exam-documents/doc-1/pdf/att-1?mode=download');

  const driveLinks = resolveExamAttachmentLinks('doc-1', {
    id: 'att-drive',
    sourceType: 'google_drive',
    externalUrl: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view',
    isAvailable: true,
  });
  assert.equal(driveLinks.isGoogleDrive, true);
  assert.equal(driveLinks.googleDriveEmbedUrl, 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/preview');
  assert.equal(driveLinks.directExternalDownloadUrl, 'https://drive.google.com/uc?export=download&id=1AbCdEfGhIjKlMnOpQrStUvWxYz');

  const missingLinks = resolveExamAttachmentLinks('doc-1', {
    id: 'att-missing',
    sourceType: 'local',
    storagePath: '',
    isAvailable: true,
  });
  assert.equal(missingLinks.isAvailable, false);
});

test('sanitizeDownloadFileName produces meaningful Arabic PDF filenames with role tag', () => {
  assert.equal(
    sanitizeDownloadFileName('اختبار الرياضيات: الفصل الثاني', 'question_paper'),
    'اختبار-الرياضيات-الفصل-الثاني-الموضوع.pdf',
  );
  assert.equal(
    sanitizeDownloadFileName('اختبار الرياضيات', 'model_answer'),
    'اختبار-الرياضيات-التصحيح-النموذجي.pdf',
  );
});

test('filterExamDocuments filters dynamically across level, term, model answer presence, and search query', () => {
  assert.equal(filterExamDocuments(SAMPLE_DOCS, {}).length, 2);
  assert.equal(filterExamDocuments(SAMPLE_DOCS, {}, true).length, 3);
  assert.equal(filterExamDocuments(SAMPLE_DOCS, { educationLevel: 'primary' }).length, 1);
  assert.equal(filterExamDocuments(SAMPLE_DOCS, { withModelAnswerOnly: true }).length, 1);
  assert.equal(filterExamDocuments(SAMPLE_DOCS, { query: 'البكالوريا' })[0]?.id, 'doc-bac-math-2025');
  assert.equal(filterExamDocuments(SAMPLE_DOCS, { term: 'third' }).length, 0);
  assert.equal(hasModelAnswer(SAMPLE_DOCS[0]), true);
  assert.equal(hasModelAnswer(SAMPLE_DOCS[1]), false);
});

test('findRelatedExamDocuments prioritizes shared subject and excludes unpublished/self', () => {
  const related = findRelatedExamDocuments(SAMPLE_DOCS[0], SAMPLE_DOCS, 4);
  assert.equal(related.length, 1);
  assert.equal(related[0].id, 'doc-5ap-math-t2');
});

test('validateExamDocumentInput enforces required metadata and valid attachment sources', () => {
  const validResult = validateExamDocumentInput(SAMPLE_DOCS[0]);
  assert.equal(validResult.valid, true);

  const missingAttachment = validateExamDocumentInput({ ...SAMPLE_DOCS[0], attachments: [] });
  assert.equal(missingAttachment.valid, false);

  const unsafeExternal = validateExamDocumentInput({
    ...SAMPLE_DOCS[0],
    attachments: [
      {
        id: 'att-bad',
        title: 'رابط غير آمن',
        role: 'question_paper',
        sourceType: 'external_url',
        externalUrl: 'http://127.0.0.1:8080/internal.pdf',
        fileName: 'internal.pdf',
        isAvailable: true,
      },
    ],
  });
  assert.equal(unsafeExternal.valid, false);
});
