import {
  EXAM_ATTACHMENT_ROLE_LABELS,
  EXAM_DOCUMENT_TYPE_LABELS,
  EXAM_EDUCATION_LEVEL_LABELS,
  EXAM_TERM_LABELS,
  type ExamAttachmentRole,
  type ExamDocument,
  type ExamDocumentType,
  type ExamEducationLevel,
  type ExamPdfAttachment,
  type ExamTerm,
} from '../types/domain.ts';
import { isValidDocumentId } from './validation.ts';

export interface ExamDocumentFilters {
  query?: string;
  educationLevel?: ExamEducationLevel | '';
  subject?: string;
  academicYear?: string;
  term?: ExamTerm | '';
  examType?: ExamDocumentType | '';
  withModelAnswerOnly?: boolean;
}

export function formatFileSizeAr(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) {
    return 'حجم غير محدد';
  }
  if (bytes < 1024) {
    return `${Math.round(bytes)} بايت`;
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} ك.ب`;
  }
  const mb = kb / 1024;
  return `${mb.toFixed(2)} م.ب`;
}

export function extractGoogleDriveFileId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  const host = parsed.hostname.toLowerCase();
  if (host !== 'drive.google.com' && host !== 'docs.google.com') {
    return null;
  }
  const pathMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/);
  if (pathMatch?.[1]) {
    return pathMatch[1];
  }
  const idParam = parsed.searchParams.get('id');
  if (idParam && /^[a-zA-Z0-9_-]{10,}$/.test(idParam)) {
    return idParam;
  }
  return null;
}

function isBlockedHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }
  // Block IPv4 private / link-local / CGNAT / metadata ranges
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return true;
    }
  }
  if (/^(fc|fd|fe80)/i.test(host)) {
    return true;
  }
  return false;
}

export function isSafeExternalHttpUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 1000) return false;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return false;
  }
  if (parsed.username || parsed.password) {
    return false;
  }
  if (isBlockedHost(parsed.hostname)) {
    return false;
  }
  return true;
}

export interface ResolvedPdfLinks {
  isAvailable: boolean;
  isGoogleDrive: boolean;
  googleDriveEmbedUrl: string | null;
  previewEndpoint: string;
  downloadEndpoint: string;
  directExternalDownloadUrl: string | null;
}

export function resolveExamAttachmentLinks(
  docId: string,
  attachment: Pick<ExamPdfAttachment, 'id' | 'sourceType' | 'storagePath' | 'externalUrl' | 'isAvailable'>,
): ResolvedPdfLinks {
  const previewEndpoint = `/api/exam-documents/${encodeURIComponent(docId)}/pdf/${encodeURIComponent(attachment.id)}?mode=preview`;
  const downloadEndpoint = `/api/exam-documents/${encodeURIComponent(docId)}/pdf/${encodeURIComponent(attachment.id)}?mode=download`;

  if (!attachment.isAvailable) {
    return {
      isAvailable: false,
      isGoogleDrive: false,
      googleDriveEmbedUrl: null,
      previewEndpoint,
      downloadEndpoint,
      directExternalDownloadUrl: null,
    };
  }

  if (attachment.sourceType === 'google_drive') {
    const driveId = attachment.externalUrl ? extractGoogleDriveFileId(attachment.externalUrl) : null;
    if (!driveId) {
      return {
        isAvailable: false,
        isGoogleDrive: true,
        googleDriveEmbedUrl: null,
        previewEndpoint,
        downloadEndpoint,
        directExternalDownloadUrl: null,
      };
    }
    return {
      isAvailable: true,
      isGoogleDrive: true,
      googleDriveEmbedUrl: `https://drive.google.com/file/d/${driveId}/preview`,
      previewEndpoint,
      downloadEndpoint,
      directExternalDownloadUrl: `https://drive.google.com/uc?export=download&id=${driveId}`,
    };
  }

  if (attachment.sourceType === 'external_url') {
    const safe = Boolean(attachment.externalUrl && isSafeExternalHttpUrl(attachment.externalUrl));
    return {
      isAvailable: safe,
      isGoogleDrive: false,
      googleDriveEmbedUrl: null,
      previewEndpoint,
      downloadEndpoint,
      directExternalDownloadUrl: safe ? attachment.externalUrl!.trim() : null,
    };
  }

  const hasLocal = Boolean(attachment.storagePath && attachment.storagePath.trim().length > 0);
  return {
    isAvailable: hasLocal,
    isGoogleDrive: false,
    googleDriveEmbedUrl: null,
    previewEndpoint,
    downloadEndpoint,
    directExternalDownloadUrl: null,
  };
}

export function sanitizeDownloadFileName(
  examTitle: string,
  role: ExamAttachmentRole,
  fallbackFileName?: string,
): string {
  const roleTag = role === 'model_answer' ? 'التصحيح-النموذجي' : role === 'supplement' ? 'ملحق' : 'الموضوع';
  const cleanedTitle = examTitle
    .replace(/[\\/:*?"<>|\r\n]+/g, ' ')
    .replace(/\s+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);

  if (cleanedTitle.length >= 3) {
    return `${cleanedTitle}-${roleTag}.pdf`;
  }
  const base = (fallbackFileName || 'exam-document.pdf')
    .replace(/[\\/:*?"<>|\r\n]+/g, '-')
    .replace(/\.pdf$/i, '');
  return `${base || 'exam-document'}.pdf`;
}

export function getQuestionPaperAttachments(doc: ExamDocument): ExamPdfAttachment[] {
  return doc.attachments.filter((a) => a.role === 'question_paper');
}

export function getModelAnswerAttachments(doc: ExamDocument): ExamPdfAttachment[] {
  return doc.attachments.filter((a) => a.role === 'model_answer');
}

export function getSupplementAttachments(doc: ExamDocument): ExamPdfAttachment[] {
  return doc.attachments.filter((a) => a.role === 'supplement');
}

export function getPrimaryQuestionAttachment(doc: ExamDocument): ExamPdfAttachment | undefined {
  return (
    doc.attachments.find((a) => a.role === 'question_paper' && a.isAvailable) ??
    doc.attachments.find((a) => a.role === 'question_paper') ??
    doc.attachments[0]
  );
}

export function hasModelAnswer(doc: ExamDocument): boolean {
  return doc.attachments.some((a) => a.role === 'model_answer' && a.isAvailable);
}

export function filterExamDocuments(
  docs: ExamDocument[],
  filters: ExamDocumentFilters,
  includeUnpublished = false,
): ExamDocument[] {
  const q = (filters.query ?? '').trim().toLowerCase();
  return docs
    .filter((doc) => {
      if (!includeUnpublished && !doc.isPublished) return false;
      if (filters.educationLevel && doc.educationLevel !== filters.educationLevel) return false;
      if (filters.subject && doc.subject !== filters.subject) return false;
      if (filters.academicYear && doc.academicYear !== filters.academicYear) return false;
      if (filters.term && doc.term !== filters.term) return false;
      if (filters.examType && doc.examType !== filters.examType) return false;
      if (filters.withModelAnswerOnly && !hasModelAnswer(doc)) return false;

      if (q) {
        const searchable = [
          doc.title,
          doc.description,
          doc.subject,
          doc.gradeLabel,
          doc.academicYear,
          EXAM_EDUCATION_LEVEL_LABELS[doc.educationLevel],
          EXAM_TERM_LABELS[doc.term],
          EXAM_DOCUMENT_TYPE_LABELS[doc.examType],
          ...doc.attachments.map((a) => `${a.title} ${EXAM_ATTACHMENT_ROLE_LABELS[a.role]}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!searchable.includes(q)) return false;
      }

      return true;
    })
    .sort((a, b) => (b.publishedDate || '').localeCompare(a.publishedDate || ''));
}

export function findRelatedExamDocuments(
  target: ExamDocument,
  allDocs: ExamDocument[],
  limit = 4,
): ExamDocument[] {
  return allDocs
    .filter((d) => d.id !== target.id && d.isPublished)
    .map((doc) => {
      let score = 0;
      if (doc.subject === target.subject) score += 4;
      if (doc.educationLevel === target.educationLevel) score += 3;
      if (doc.gradeLabel === target.gradeLabel) score += 2;
      if (doc.term === target.term) score += 1;
      if (doc.examType === target.examType) score += 1;
      return { doc, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || (b.doc.publishedDate || '').localeCompare(a.doc.publishedDate || ''))
    .slice(0, limit)
    .map((entry) => entry.doc);
}

export function validateExamDocumentInput(
  input: Partial<ExamDocument>,
): { valid: true } | { valid: false; error: string } {
  if (!input.id || !isValidDocumentId(input.id)) {
    return { valid: false, error: 'معرف الوثيقة غير صالح.' };
  }
  if (!input.title || input.title.trim().length < 3 || input.title.trim().length > 220) {
    return { valid: false, error: 'يرجى إدخال عنوان واضح للفرض أو الاختبار (3 أحرف على الأقل).' };
  }
  if (!input.slug || !/^[a-z0-9-]+$/.test(input.slug.trim())) {
    return { valid: false, error: 'الرابط المختصر (Slug) يجب أن يحتوي على أحرف إنجليزية صغيرة وأرقام وشرطات فقط.' };
  }
  if (!input.educationLevel || !['primary', 'middle', 'secondary'].includes(input.educationLevel)) {
    return { valid: false, error: 'يرجى اختيار الطور التعليمي.' };
  }
  if (!input.gradeLabel || input.gradeLabel.trim().length < 2) {
    return { valid: false, error: 'يرجى تحديد السنة الدراسية أو الشعبة.' };
  }
  if (!input.subject || input.subject.trim().length < 2) {
    return { valid: false, error: 'يرجى تحديد المادة التعليمية.' };
  }
  if (!input.academicYear || input.academicYear.trim().length < 4) {
    return { valid: false, error: 'يرجى تحديد السنة الدراسية (مثال: 2025/2026).' };
  }
  if (!input.term || !['first', 'second', 'third', 'annual'].includes(input.term)) {
    return { valid: false, error: 'يرجى اختيار الفصل الدراسي.' };
  }
  if (!input.examType || !['test', 'examination', 'official_exam', 'practice_exam'].includes(input.examType)) {
    return { valid: false, error: 'يرجى اختيار نوع الوثيقة (فرض، اختبار، امتحان رسمي، أو نموذج تدريبي).' };
  }
  const attachments = Array.isArray(input.attachments) ? input.attachments : [];
  if (attachments.length === 0) {
    return { valid: false, error: 'يجب إرفاق ملف PDF واحد على الأقل (موضوع الامتحان).' };
  }
  for (const att of attachments) {
    if (!att.id || !isValidDocumentId(att.id)) {
      return { valid: false, error: 'معرف أحد المرفقات غير صالح.' };
    }
    if (att.sourceType === 'google_drive') {
      if (!att.externalUrl || !extractGoogleDriveFileId(att.externalUrl)) {
        return { valid: false, error: `رابط Google Drive للمرفق "${att.title || att.id}" غير صالح.` };
      }
    } else if (att.sourceType === 'external_url') {
      if (!att.externalUrl || !isSafeExternalHttpUrl(att.externalUrl)) {
        return { valid: false, error: `الرابط المباشر للمرفق "${att.title || att.id}" غير صالح أو غير آمن.` };
      }
    } else if (!att.storagePath || att.storagePath.trim().length === 0) {
      return { valid: false, error: `يرجى رفع ملف PDF للمرفق "${att.title || att.id}".` };
    }
  }
  return { valid: true };
}
