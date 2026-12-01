import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FileCheck2, RotateCcw, Search, X } from 'lucide-react';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { EmptyState, LoadingState } from '../../components/common/StateViews';
import { ExamDocumentCard } from '../../components/exams/ExamDocumentCard';
import { IntegratedPdfViewer } from '../../components/exams/IntegratedPdfViewer';
import { useCatalog } from '../../context/CatalogContext';
import { filterExamDocuments } from '../../lib/exam-documents';
import { applySeoMetadata } from '../../lib/seo';
import {
  EXAM_ACADEMIC_YEARS,
  EXAM_DOCUMENT_TYPE_LABELS,
  EXAM_EDUCATION_LEVEL_LABELS,
  EXAM_SUBJECTS,
  EXAM_TERM_LABELS,
  type ExamDocument,
  type ExamDocumentType,
  type ExamEducationLevel,
  type ExamTerm,
} from '../../types/domain';

export function ExamDocumentsPage() {
  const { examDocuments, loading } = useCatalog();
  const [searchParams, setSearchParams] = useSearchParams();

  const [query, setQuery] = useState<string>(() => searchParams.get('q') ?? '');
  const [educationLevel, setEducationLevel] = useState<ExamEducationLevel | ''>(() => {
    const lvl = searchParams.get('level');
    return lvl === 'primary' || lvl === 'middle' || lvl === 'secondary' ? lvl : '';
  });
  const [subject, setSubject] = useState<string>(() => searchParams.get('subject') ?? '');
  const [academicYear, setAcademicYear] = useState<string>(() => searchParams.get('year') ?? '');
  const [term, setTerm] = useState<ExamTerm | ''>(() => {
    const t = searchParams.get('term');
    return t === 'first' || t === 'second' || t === 'third' || t === 'annual' ? t : '';
  });
  const [examType, setExamType] = useState<ExamDocumentType | ''>(() => {
    const et = searchParams.get('type');
    return et === 'test' || et === 'examination' || et === 'official_exam' || et === 'practice_exam'
      ? et
      : '';
  });
  const [withModelAnswerOnly, setWithModelAnswerOnly] = useState<boolean>(false);

  const [previewState, setPreviewState] = useState<{
    doc: ExamDocument;
    attachmentId?: string;
  } | null>(null);

  useEffect(() => {
    applySeoMetadata({
      title: 'بنك الفروض والاختبارات والامتحانات الرسمية PDF — بوابة التربية',
      description:
        'تصفح وحمّل فروض واختبارات الفصل الأول والثاني والثالث والامتحانات الرسمية مع التصحيح النموذجي بصيغة PDF لجميع الأطوار التعليمية في الجزائر.',
      canonicalPath: '/exam-documents',
      structuredData: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: 'بنك الفروض والاختبارات والامتحانات الرسمية PDF — بوابة التربية',
        description:
          'مكتبة منظمة للفروض والاختبارات والامتحانات الرسمية والنماذج التدريبية مع المعاينة المباشرة والتحميل بصيغة PDF.',
        url: `${window.location.origin}/exam-documents`,
      },
    });
  }, []);

  // Close quick preview modal with Escape key
  useEffect(() => {
    if (!previewState) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewState(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewState]);

  const subjectOptions = useMemo(() => {
    const set = new Set<string>(EXAM_SUBJECTS);
    for (const d of examDocuments) {
      if (d.subject) set.add(d.subject);
    }
    return Array.from(set);
  }, [examDocuments]);

  const yearOptions = useMemo(() => {
    const set = new Set<string>(EXAM_ACADEMIC_YEARS);
    for (const d of examDocuments) {
      if (d.academicYear) set.add(d.academicYear);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [examDocuments]);

  const filteredDocs = useMemo(
    () =>
      filterExamDocuments(examDocuments, {
        query,
        educationLevel,
        subject,
        academicYear,
        term,
        examType,
        withModelAnswerOnly,
      }),
    [examDocuments, query, educationLevel, subject, academicYear, term, examType, withModelAnswerOnly],
  );

  const hasActiveFilters = Boolean(
    query.trim() || educationLevel || subject || academicYear || term || examType || withModelAnswerOnly,
  );

  const handleResetFilters = () => {
    setQuery('');
    setEducationLevel('');
    setSubject('');
    setAcademicYear('');
    setTerm('');
    setExamType('');
    setWithModelAnswerOnly(false);
    setSearchParams({}, { replace: true });
  };

  if (loading && examDocuments.length === 0) {
    return <LoadingState message="جاري تحميل بنك الفروض والاختبارات..." />;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Breadcrumbs items={[{ label: 'بنك الفروض والاختبارات PDF' }]} />

      {/* Page Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 mb-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <p className="text-xs font-bold text-[#006233] mb-2">
              المكتبة الامتحانية الرقمية · PDF قابل للمعاينة والتحميل المباشر
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#123B5D] mb-2.5">
              بنك الفروض والاختبارات والامتحانات الرسمية
            </h1>
            <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
              تصفح نماذج الفروض المحروسة، الاختبارات الفصلية، مواضيع الشهادات الرسمية، والامتحانات
              التجريبية حسب الطور والمادة والفصل، مع معاينة فورية داخل الموقع وتحميل الملفات الأصلية
              والتصحيح النموذجي المنفصل.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl px-4 py-3 text-center min-w-[110px]">
              <div className="text-xl font-extrabold text-[#123B5D] tabular-nums">
                {examDocuments.filter((d) => d.isPublished).length}
              </div>
              <div className="text-xs text-slate-500">وثيقة منشورة</div>
            </div>
          </div>
        </div>
      </div>

      {/* Dynamic Search & Filters Toolbar */}
      <section
        aria-label="أدوات البحث وتصفية الاختبارات"
        className="bg-white border border-slate-200 rounded-xl p-5 mb-8 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Search Title */}
          <div className="md:col-span-4">
            <label htmlFor="exam-search-input" className="block text-xs font-bold text-slate-700 mb-1">
              البحث في عنوان الاختبار أو الوصف
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="exam-search-input"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="مثال: بكالوريا، رياضيات، شهادة التعليم المتوسط..."
                className="w-full bg-slate-50 border border-slate-300 rounded-lg pr-9 pl-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-[#2D8FCB]"
              />
            </div>
          </div>

          {/* Education Level */}
          <div className="md:col-span-2">
            <label htmlFor="exam-level-select" className="block text-xs font-bold text-slate-700 mb-1">
              الطور التعليمي
            </label>
            <select
              id="exam-level-select"
              value={educationLevel}
              onChange={(e) => setEducationLevel(e.target.value as ExamEducationLevel | '')}
              className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900"
            >
              <option value="">كل الأطوار</option>
              {(Object.keys(EXAM_EDUCATION_LEVEL_LABELS) as ExamEducationLevel[]).map((lvl) => (
                <option key={lvl} value={lvl}>
                  {EXAM_EDUCATION_LEVEL_LABELS[lvl]}
                </option>
              ))}
            </select>
          </div>

          {/* Subject */}
          <div className="md:col-span-2">
            <label htmlFor="exam-subject-select" className="block text-xs font-bold text-slate-700 mb-1">
              المادة
            </label>
            <select
              id="exam-subject-select"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900"
            >
              <option value="">كل المواد</option>
              {subjectOptions.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </div>

          {/* Academic Year */}
          <div className="md:col-span-2">
            <label htmlFor="exam-year-select" className="block text-xs font-bold text-slate-700 mb-1">
              السنة الدراسية
            </label>
            <select
              id="exam-year-select"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900"
            >
              <option value="">كل السنوات</option>
              {yearOptions.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          {/* Term */}
          <div className="md:col-span-2">
            <label htmlFor="exam-term-select" className="block text-xs font-bold text-slate-700 mb-1">
              الفصل الدراسي
            </label>
            <select
              id="exam-term-select"
              value={term}
              onChange={(e) => setTerm(e.target.value as ExamTerm | '')}
              className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900"
            >
              <option value="">كل الفصول</option>
              {(Object.keys(EXAM_TERM_LABELS) as ExamTerm[]).map((t) => (
                <option key={t} value={t}>
                  {EXAM_TERM_LABELS[t]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Exam Type Buttons, Model Answer Toggle & Result Summary */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="تصفية حسب نوع الامتحان">
            <button
              type="button"
              onClick={() => setExamType('')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                examType === ''
                  ? 'bg-[#123B5D] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              جميع الأنواع
            </button>
            {(Object.keys(EXAM_DOCUMENT_TYPE_LABELS) as ExamDocumentType[]).map((et) => (
              <button
                key={et}
                type="button"
                onClick={() => setExamType(et)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                  examType === et
                    ? 'bg-[#123B5D] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {EXAM_DOCUMENT_TYPE_LABELS[et]}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setWithModelAnswerOnly((prev) => !prev)}
              aria-pressed={withModelAnswerOnly}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                withModelAnswerOnly
                  ? 'bg-[#006233] text-white'
                  : 'bg-emerald-50 text-[#006233] border border-emerald-200 hover:bg-emerald-100'
              }`}
            >
              <FileCheck2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>مع التصحيح النموذجي</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            <span data-testid="exam-results-count" className="text-xs font-bold text-slate-600 tabular-nums">
              {filteredDocs.length} من أصل {examDocuments.filter((d) => d.isPublished).length} وثيقة
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#D21034] hover:underline whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                إعادة ضبط الفلاتر
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Results Grid */}
      {filteredDocs.length === 0 ? (
        <EmptyState
          title="لا توجد فروض أو اختبارات مطابقة لبحثك"
          description="جرّب تعديل كلمات البحث أو إلغاء بعض فلاتر الطور والمادة والسنة الدراسية."
          actionLabel="عرض كل الوثائق"
          onAction={handleResetFilters}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredDocs.map((docItem) => (
            <ExamDocumentCard
              key={docItem.id}
              examDoc={docItem}
              onPreview={(doc, attachmentId) => setPreviewState({ doc, attachmentId })}
            />
          ))}
        </div>
      )}

      {/* Inline Integrated PDF Preview Modal */}
      {previewState && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pdf-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden">
            <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50">
              <div className="min-w-0">
                <h2 id="pdf-modal-title" className="text-sm sm:text-base font-extrabold text-[#123B5D] truncate">
                  {previewState.doc.title}
                </h2>
                <p className="text-xs text-slate-600 truncate">
                  {EXAM_EDUCATION_LEVEL_LABELS[previewState.doc.educationLevel]} · {previewState.doc.gradeLabel} ·{' '}
                  {previewState.doc.subject}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Link
                  to={`/exam-documents/${previewState.doc.slug}`}
                  onClick={() => setPreviewState(null)}
                  className="hidden sm:inline-flex px-3 py-1.5 border border-[#123B5D] text-[#123B5D] text-xs font-bold rounded-lg hover:bg-[#123B5D] hover:text-white transition-colors whitespace-nowrap"
                >
                  صفحة الامتحان الكاملة
                </Link>
                <button
                  type="button"
                  onClick={() => setPreviewState(null)}
                  aria-label="إغلاق المعاينة"
                  className="p-2 rounded-lg text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="p-3 sm:p-4 overflow-y-auto">
              <IntegratedPdfViewer
                examDoc={previewState.doc}
                initialAttachmentId={previewState.attachmentId}
                compactHeight
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
