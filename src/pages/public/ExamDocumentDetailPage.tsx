import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Calendar,
  Clock,
  Download,
  Eye,
  FileCheck2,
  FileText,
  GraduationCap,
  Layers,
  Paperclip,
} from 'lucide-react';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { EmptyState, LoadingState } from '../../components/common/StateViews';
import { ExamDocumentCard } from '../../components/exams/ExamDocumentCard';
import { IntegratedPdfViewer } from '../../components/exams/IntegratedPdfViewer';
import { useCatalog } from '../../context/CatalogContext';
import {
  findRelatedExamDocuments,
  formatFileSizeAr,
  getModelAnswerAttachments,
  getPrimaryQuestionAttachment,
  getQuestionPaperAttachments,
  getSupplementAttachments,
  resolveExamAttachmentLinks,
  sanitizeDownloadFileName,
} from '../../lib/exam-documents';
import { applySeoMetadata } from '../../lib/seo';
import { triggerExamPdfDownload } from '../../services/api.service';
import {
  EXAM_DOCUMENT_TYPE_LABELS,
  EXAM_EDUCATION_LEVEL_LABELS,
  EXAM_TERM_LABELS,
  type ExamDocument,
  type ExamPdfAttachment,
} from '../../types/domain';

export function ExamDocumentDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { examDocuments, loading } = useCatalog();
  const viewerSectionRef = useRef<HTMLDivElement | null>(null);

  const examDoc = useMemo(
    () => examDocuments.find((d) => d.slug === slug || d.id === slug),
    [examDocuments, slug],
  );

  const [activeViewerDoc, setActiveViewerDoc] = useState<ExamDocument | null>(null);
  const [selectedAttachmentId, setSelectedAttachmentId] = useState<string | undefined>(undefined);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadFeedback, setDownloadFeedback] = useState<string | null>(null);
  const currentDocId = examDoc?.id;

  useEffect(() => {
    if (examDoc) {
      setActiveViewerDoc(examDoc);
      setSelectedAttachmentId(getPrimaryQuestionAttachment(examDoc)?.id);
      setDownloadFeedback(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentDocId]);

  useEffect(() => {
    if (!examDoc) return;
    applySeoMetadata({
      title: `${examDoc.title} — بنك الفروض والاختبارات | بوابة التربية`,
      description:
        examDoc.description ||
        `معاينة وتحميل ${examDoc.title} (${examDoc.gradeLabel} - ${examDoc.subject} - ${EXAM_TERM_LABELS[examDoc.term]} ${examDoc.academicYear}) بصيغة PDF.`,
      canonicalPath: `/exam-documents/${examDoc.slug}`,
      ogType: 'article',
      structuredData: {
        '@context': 'https://schema.org',
        '@type': 'LearningResource',
        name: examDoc.title,
        description: examDoc.description,
        educationalLevel: EXAM_EDUCATION_LEVEL_LABELS[examDoc.educationLevel],
        learningResourceType: EXAM_DOCUMENT_TYPE_LABELS[examDoc.examType],
        inLanguage: 'ar',
        datePublished: examDoc.publishedDate,
        url: `${window.location.origin}/exam-documents/${examDoc.slug}`,
      },
    });
  }, [examDoc]);

  const relatedDocs = useMemo(
    () => (examDoc ? findRelatedExamDocuments(examDoc, examDocuments, 3) : []),
    [examDoc, examDocuments],
  );

  if (loading && examDocuments.length === 0) {
    return <LoadingState message="جاري تحميل تفاصيل الامتحان..." />;
  }

  if (!examDoc) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16">
        <EmptyState
          title="الوثيقة الامتحانية غير موجودة"
          description="ربما تم نقل أو حذف هذا الفرض أو الاختبار. يمكنك العودة إلى بنك الفروض والاختبارات."
          actionLabel="العودة إلى بنك الفروض والاختبارات"
          actionTo="/exam-documents"
        />
      </div>
    );
  }

  const questionPapers = getQuestionPaperAttachments(examDoc);
  const modelAnswers = getModelAnswerAttachments(examDoc);
  const supplements = getSupplementAttachments(examDoc);

  const handleSelectAttachmentForViewer = (attachmentId: string) => {
    setActiveViewerDoc(examDoc);
    setSelectedAttachmentId(attachmentId);
    viewerSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleDownloadAttachment = async (att: ExamPdfAttachment) => {
    const links = resolveExamAttachmentLinks(examDoc.id, att);
    if (!links.isAvailable) {
      setDownloadFeedback('هذا الملف غير متاح للتحميل حالياً.');
      return;
    }
    setDownloadFeedback(null);
    setDownloadingId(att.id);
    try {
      const savedName = await triggerExamPdfDownload(links.downloadEndpoint, {
        fallbackFileName: sanitizeDownloadFileName(examDoc.title, att.role, att.fileName),
        directExternalUrl: links.isGoogleDrive ? links.directExternalDownloadUrl : null,
      });
      setDownloadFeedback(`تم بدء تحميل الملف: ${savedName}`);
    } catch (err) {
      setDownloadFeedback(err instanceof Error ? err.message : 'تعذر تحميل الملف.');
    } finally {
      setDownloadingId(null);
    }
  };

  const renderAttachmentRow = (
    att: ExamPdfAttachment,
    accent: 'question' | 'answer' | 'supplement',
  ) => {
    const links = resolveExamAttachmentLinks(examDoc.id, att);
    const isSelected = activeViewerDoc?.id === examDoc.id && selectedAttachmentId === att.id;
    const isAnswer = accent === 'answer';

    return (
      <div
        key={att.id}
        className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          isAnswer
            ? 'bg-emerald-50/50 border-emerald-200'
            : 'bg-[#F8FAFC] border-slate-200'
        }`}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1">
            {isAnswer ? (
              <FileCheck2 className="w-4 h-4 text-[#006233] shrink-0" aria-hidden="true" />
            ) : accent === 'supplement' ? (
              <Paperclip className="w-4 h-4 text-[#D9A441] shrink-0" aria-hidden="true" />
            ) : (
              <FileText className="w-4 h-4 text-[#123B5D] shrink-0" aria-hidden="true" />
            )}
            <h3 className="text-sm font-extrabold text-[#123B5D] truncate">{att.title}</h3>
          </div>
          <p className="text-xs text-slate-600 tabular-nums">
            <span>{formatFileSizeAr(att.fileSizeBytes)}</span>
            {att.pageCount ? (
              <>
                <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                <span>{att.pageCount} صفحات</span>
              </>
            ) : null}
            <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
            <span>{att.sourceType === 'google_drive' ? 'Google Drive' : 'ملف PDF مباشر'}</span>
            {!links.isAvailable && (
              <>
                <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                <span className="text-[#D21034] font-bold">غير متوفر حالياً</span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={!links.isAvailable}
            onClick={() => handleSelectAttachmentForViewer(att.id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap disabled:opacity-40 ${
              isSelected
                ? 'bg-[#123B5D] text-white'
                : 'bg-white border border-slate-300 text-[#123B5D] hover:border-[#123B5D]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isSelected ? 'قيد المعاينة' : 'معاينة في العارض'}</span>
          </button>

          <button
            type="button"
            disabled={!links.isAvailable || downloadingId === att.id}
            onClick={() => void handleDownloadAttachment(att)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold text-white transition-colors whitespace-nowrap disabled:opacity-40 ${
              isAnswer ? 'bg-[#006233] hover:bg-[#004d28]' : 'bg-[#123B5D] hover:bg-[#0B2740]'
            }`}
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{downloadingId === att.id ? 'جاري التحميل...' : 'تحميل PDF'}</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Breadcrumbs
        items={[
          { label: 'بنك الفروض والاختبارات PDF', to: '/exam-documents' },
          { label: examDoc.title },
        ]}
      />

      {/* Header Metadata Card */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 mb-8">
        <div className="text-xs font-bold text-[#2D8FCB] mb-2">
          {EXAM_EDUCATION_LEVEL_LABELS[examDoc.educationLevel]} · {EXAM_DOCUMENT_TYPE_LABELS[examDoc.examType]}
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#123B5D] leading-snug mb-4">
          {examDoc.title}
        </h1>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 py-4 border-y border-slate-100 mb-5 text-xs">
          <div className="flex items-center gap-2 text-slate-700">
            <GraduationCap className="w-4 h-4 text-[#123B5D] shrink-0" aria-hidden="true" />
            <div>
              <span className="block text-slate-400">المستوى</span>
              <span className="font-bold text-slate-900">{examDoc.gradeLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-slate-700">
            <Layers className="w-4 h-4 text-[#006233] shrink-0" aria-hidden="true" />
            <div>
              <span className="block text-slate-400">المادة</span>
              <span className="font-bold text-slate-900">{examDoc.subject}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-slate-700">
            <Calendar className="w-4 h-4 text-[#D9A441] shrink-0" aria-hidden="true" />
            <div>
              <span className="block text-slate-400">السنة والفصل</span>
              <span className="font-bold text-slate-900 tabular-nums">
                {EXAM_TERM_LABELS[examDoc.term]} · {examDoc.academicYear}
              </span>
            </div>
          </div>

          {typeof examDoc.durationMinutes === 'number' && examDoc.durationMinutes > 0 && (
            <div className="flex items-center gap-2 text-slate-700">
              <Clock className="w-4 h-4 text-[#2D8FCB] shrink-0" aria-hidden="true" />
              <div>
                <span className="block text-slate-400">المدة الزمنية</span>
                <span className="font-bold text-slate-900 tabular-nums">
                  {examDoc.durationMinutes} دقيقة
                </span>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 text-slate-700">
            <Download className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
            <div>
              <span className="block text-slate-400">تاريخ النشر</span>
              <span className="font-bold text-slate-900 tabular-nums">{examDoc.publishedDate}</span>
            </div>
          </div>
        </div>

        {examDoc.description && (
          <p className="text-sm text-slate-700 leading-relaxed max-w-4xl">{examDoc.description}</p>
        )}

        {downloadFeedback && (
          <div className="mt-4 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs font-bold text-[#123B5D]">
            {downloadFeedback}
          </div>
        )}
      </section>

      {/* Distinct Question Paper vs. Separate Model Answer Downloads */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Original Exam / Question Paper Section */}
        <section
          aria-labelledby="question-paper-heading"
          className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6"
        >
          <div className="flex items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#123B5D]" aria-hidden="true" />
              <h2 id="question-paper-heading" className="text-lg font-extrabold text-[#123B5D]">
                موضوع الامتحان (الأسئلة)
              </h2>
            </div>
            <span className="text-xs font-bold text-slate-500">الموضوع الأصلي PDF</span>
          </div>

          {questionPapers.length === 0 ? (
            <p className="text-xs text-slate-500">لم يتم إرفاق ملف الموضوع بعد.</p>
          ) : (
            <div className="space-y-3">
              {questionPapers.map((att) => renderAttachmentRow(att, 'question'))}
            </div>
          )}
        </section>

        {/* Separate Model Answer Section */}
        <section
          aria-labelledby="model-answer-heading"
          className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6"
        >
          <div className="flex items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <FileCheck2 className="w-5 h-5 text-[#006233]" aria-hidden="true" />
              <h2 id="model-answer-heading" className="text-lg font-extrabold text-[#006233]">
                التصحيح النموذجي (ملف منفصل)
              </h2>
            </div>
            <span className="text-xs font-bold text-[#006233]">
              {modelAnswers.length > 0 ? 'متاح للمعاينة والتحميل' : 'غير مرفق بعد'}
            </span>
          </div>

          {modelAnswers.length === 0 ? (
            <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 border border-slate-200 rounded-xl p-4">
              ملف التصحيح النموذجي المنفصل غير مرفق بعد لهذا الموضوع. يمكنك معاينة وتحميل ورقة
              الأسئلة حالياً.
            </p>
          ) : (
            <div className="space-y-3">
              {modelAnswers.map((att) => renderAttachmentRow(att, 'answer'))}
            </div>
          )}
        </section>
      </div>

      {/* Additional Attachments if any */}
      {supplements.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 mb-8">
          <h2 className="text-base font-extrabold text-[#123B5D] mb-4">ملفات وملاحق إضافية</h2>
          <div className="space-y-3">
            {supplements.map((att) => renderAttachmentRow(att, 'supplement'))}
          </div>
        </section>
      )}

      {/* Integrated On-Page PDF Viewer */}
      <section ref={viewerSectionRef} className="mb-12">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="text-xl font-extrabold text-[#123B5D]">
            المعاينة المباشرة للوثيقة داخل الموقع
          </h2>
          <Link
            to="/exam-documents"
            className="text-xs font-bold text-[#2D8FCB] hover:text-[#123B5D] whitespace-nowrap"
          >
            تصفح المزيد من الامتحانات
          </Link>
        </div>

        <IntegratedPdfViewer
          examDoc={activeViewerDoc ?? examDoc}
          initialAttachmentId={selectedAttachmentId}
        />
      </section>

      {/* Related Examinations */}
      {relatedDocs.length > 0 && (
        <section aria-labelledby="related-exams-heading">
          <div className="flex items-end justify-between gap-4 mb-6">
            <div>
              <h2 id="related-exams-heading" className="text-xl font-extrabold text-[#123B5D]">
                فروض واختبارات ذات صلة
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                مواضيع مشابهة في نفس المادة أو الطور التعليمي للتحضير الشامل.
              </p>
            </div>
            <Link
              to={`/exam-documents?subject=${encodeURIComponent(examDoc.subject)}`}
              className="text-xs font-bold text-[#2D8FCB] hover:text-[#123B5D] whitespace-nowrap"
            >
              عرض كل مواضيع {examDoc.subject}
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {relatedDocs.map((rel) => (
              <ExamDocumentCard
                key={rel.id}
                examDoc={rel}
                onPreview={(doc, attId) => {
                  setActiveViewerDoc(doc);
                  setSelectedAttachmentId(attId);
                  viewerSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
