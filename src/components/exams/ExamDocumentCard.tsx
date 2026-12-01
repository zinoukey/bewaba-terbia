import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Eye, FileCheck2, FileText } from 'lucide-react';
import {
  formatFileSizeAr,
  getModelAnswerAttachments,
  getPrimaryQuestionAttachment,
  hasModelAnswer,
  resolveExamAttachmentLinks,
  sanitizeDownloadFileName,
} from '../../lib/exam-documents';
import { triggerExamPdfDownload } from '../../services/api.service';
import {
  EXAM_DOCUMENT_TYPE_LABELS,
  EXAM_EDUCATION_LEVEL_LABELS,
  EXAM_TERM_LABELS,
  type ExamDocument,
} from '../../types/domain';

interface ExamDocumentCardProps {
  examDoc: ExamDocument;
  onPreview: (doc: ExamDocument, attachmentId?: string) => void;
}

export function ExamDocumentCard({ examDoc, onPreview }: ExamDocumentCardProps) {
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const primaryAttachment = getPrimaryQuestionAttachment(examDoc);
  const modelAnswers = getModelAnswerAttachments(examDoc);
  const answerIncluded = hasModelAnswer(examDoc);

  const primaryLinks = primaryAttachment
    ? resolveExamAttachmentLinks(examDoc.id, primaryAttachment)
    : null;

  const totalPages =
    primaryAttachment?.pageCount ??
    examDoc.attachments.find((a) => typeof a.pageCount === 'number' && a.pageCount > 0)?.pageCount;

  const handleDownload = async () => {
    if (!primaryAttachment || !primaryLinks || !primaryLinks.isAvailable) {
      setDownloadError('الرابط غير متوفر حالياً.');
      return;
    }
    setDownloadError(null);
    setDownloading(true);
    try {
      await triggerExamPdfDownload(primaryLinks.downloadEndpoint, {
        fallbackFileName: sanitizeDownloadFileName(
          examDoc.title,
          primaryAttachment.role,
          primaryAttachment.fileName,
        ),
        directExternalUrl: primaryLinks.isGoogleDrive ? primaryLinks.directExternalDownloadUrl : null,
      });
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'تعذر تنزيل الملف.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <article
      data-testid={`exam-card-${examDoc.id}`}
      className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between hover:border-[#2D8FCB] transition-colors"
    >
      <div>
        {/* Top Context Row (PDF Icon + Unboxed Crisp Metadata) */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-red-50 border border-red-100 text-[#D21034] flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 text-xs text-slate-600 leading-relaxed">
              <span className="font-bold text-[#123B5D]">
                {EXAM_EDUCATION_LEVEL_LABELS[examDoc.educationLevel]}
              </span>
              <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
              <span>{examDoc.gradeLabel}</span>
            </div>
          </div>

          <span className="text-[11px] font-bold text-[#123B5D] whitespace-nowrap shrink-0">
            {EXAM_DOCUMENT_TYPE_LABELS[examDoc.examType]}
          </span>
        </div>

        {/* Title */}
        <h2 className="text-base font-extrabold text-[#123B5D] leading-snug mb-2">
          <Link to={`/exam-documents/${examDoc.slug}`} className="hover:text-[#2D8FCB] transition-colors">
            {examDoc.title}
          </Link>
        </h2>

        {/* Structured Subject, Academic Year & Term */}
        <div className="text-xs text-slate-600 mb-3 leading-relaxed">
          <span className="font-semibold text-slate-800">{examDoc.subject}</span>
          <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
          <span>{EXAM_TERM_LABELS[examDoc.term]}</span>
          <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
          <span className="tabular-nums">{examDoc.academicYear}</span>
        </div>

        {/* File Metrics: Size, Pages, Date & Model Answer Availability */}
        <div className="text-xs text-slate-500 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-2.5 gap-y-1 tabular-nums">
          <span>PDF · {formatFileSizeAr(primaryAttachment?.fileSizeBytes)}</span>
          {totalPages ? (
            <>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span>{totalPages} صفحات</span>
            </>
          ) : null}
          {examDoc.publishedDate ? (
            <>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span>نُشر في {examDoc.publishedDate}</span>
            </>
          ) : null}
        </div>

        {answerIncluded && (
          <div className="mt-2.5 flex items-center gap-1.5 text-xs font-bold text-[#006233]">
            <FileCheck2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              التصحيح النموذجي مرفق ({modelAnswers.length === 1 ? 'ملف منفصل' : `${modelAnswers.length} ملفات`})
            </span>
          </div>
        )}
      </div>

      {downloadError && (
        <p className="mt-3 text-xs font-medium text-[#D21034] bg-red-50 border border-red-100 rounded-lg px-2.5 py-1.5">
          {downloadError}
        </p>
      )}

      {/* Card Actions */}
      <div className="mt-4 pt-3.5 border-t border-slate-100 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onPreview(examDoc, primaryAttachment?.id)}
          disabled={!primaryLinks?.isAvailable}
          className="flex-1 min-w-[115px] inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#123B5D] text-white text-xs font-bold rounded-lg hover:bg-[#0B2740] disabled:opacity-45 transition-colors whitespace-nowrap"
        >
          <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>معاينة PDF</span>
        </button>

        <button
          type="button"
          onClick={() => void handleDownload()}
          disabled={!primaryLinks?.isAvailable || downloading}
          className="flex-1 min-w-[115px] inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#006233] text-white text-xs font-bold rounded-lg hover:bg-[#004d28] disabled:opacity-45 transition-colors whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{downloading ? 'جاري التحميل...' : 'تحميل PDF'}</span>
        </button>

        <Link
          to={`/exam-documents/${examDoc.slug}`}
          className="w-full text-center text-xs font-bold text-[#2D8FCB] hover:text-[#123B5D] py-1 transition-colors"
        >
          صفحة التفاصيل والموضوع والحل
        </Link>
      </div>
    </article>
  );
}
