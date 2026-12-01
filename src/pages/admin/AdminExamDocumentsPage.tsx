import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  CheckCircle2,
  Edit3,
  ExternalLink,
  FileCheck2,
  FileText,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCatalog } from '../../context/CatalogContext';
import {
  formatFileSizeAr,
  hasModelAnswer,
  validateExamDocumentInput,
} from '../../lib/exam-documents';
import {
  deleteAdminExamDocumentOnServer,
  fetchAdminExamDocuments,
  saveAdminExamDocumentOnServer,
  uploadAdminExamPdf,
} from '../../services/api.service';
import { adminDeleteDoc, adminSaveExamDocument } from '../../services/firestore-admin.service';
import {
  EXAM_ACADEMIC_YEARS,
  EXAM_ATTACHMENT_ROLE_LABELS,
  EXAM_DOCUMENT_TYPE_LABELS,
  EXAM_EDUCATION_LEVEL_LABELS,
  EXAM_SUBJECTS,
  EXAM_TERM_LABELS,
  type ExamAttachmentRole,
  type ExamDocument,
  type ExamDocumentType,
  type ExamEducationLevel,
  type ExamPdfAttachment,
  type ExamPdfSourceType,
  type ExamTerm,
} from '../../types/domain';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

function buildEmptyAttachment(role: ExamAttachmentRole): ExamPdfAttachment {
  return {
    id: `att-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    title:
      role === 'model_answer'
        ? 'التصحيح النموذجي وسلم التنقيط'
        : role === 'supplement'
          ? 'ملحق إضافي'
          : 'موضوع الامتحان (الأسئلة)',
    role,
    sourceType: 'local',
    storagePath: '',
    externalUrl: '',
    fileName: '',
    fileSizeBytes: undefined,
    pageCount: undefined,
    isAvailable: true,
  };
}

function buildEmptyExamDocument(): ExamDocument {
  const today = new Date().toISOString().slice(0, 10);
  const stamp = Date.now().toString(36);
  return {
    id: `examdoc-${stamp}`,
    title: '',
    slug: `exam-${stamp}`,
    description: '',
    educationLevel: 'secondary',
    gradeLabel: 'الثالثة ثانوي',
    subject: EXAM_SUBJECTS[0],
    academicYear: EXAM_ACADEMIC_YEARS[0],
    term: 'first',
    examType: 'examination',
    durationMinutes: 120,
    publishedDate: today,
    isPublished: true,
    downloadCount: 0,
    attachments: [buildEmptyAttachment('question_paper')],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

function readFileAsBase64AndPages(file: File): Promise<{ base64: string; pageCount?: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const arrayBuffer = reader.result as ArrayBuffer;
        const bytes = new Uint8Array(arrayBuffer);
        let pageCount: number | undefined;
        try {
          const pdf = await pdfjsLib.getDocument({ data: bytes.slice() }).promise;
          pageCount = pdf.numPages;
          void pdf.cleanup();
        } catch {
          // Leave pageCount undefined if pdfjs cannot pre-read metadata
        }

        const blobReader = new FileReader();
        blobReader.onload = () => {
          const dataUrl = String(blobReader.result ?? '');
          resolve({ base64: dataUrl, pageCount });
        };
        blobReader.onerror = () => reject(new Error('تعذر قراءة الملف.'));
        blobReader.readAsDataURL(file);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error('فشل قراءة ملف PDF.'));
    reader.readAsArrayBuffer(file);
  });
}

export function AdminExamDocumentsPage() {
  const { getIdToken } = useAuth();
  const { refreshCatalog } = useCatalog();

  const [documents, setDocuments] = useState<ExamDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<ExamDocument>(buildEmptyExamDocument);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [uploadingAttId, setUploadingAttId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const list = await fetchAdminExamDocuments(token);
      setDocuments(list);
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر تحميل قائمة الاختبارات.',
      });
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  const handleEdit = (docItem: ExamDocument) => {
    setEditingId(docItem.id);
    setForm({
      ...docItem,
      attachments: (docItem.attachments ?? []).map((a) => ({ ...a })),
    });
    setStatusMessage(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResetForm = () => {
    setEditingId(null);
    setForm(buildEmptyExamDocument());
    setStatusMessage(null);
  };

  const updateAttachment = (attId: string, patch: Partial<ExamPdfAttachment>) => {
    setForm((prev) => ({
      ...prev,
      attachments: prev.attachments.map((att) => (att.id === attId ? { ...att, ...patch } : att)),
    }));
  };

  const addAttachmentSlot = (role: ExamAttachmentRole) => {
    setForm((prev) => ({
      ...prev,
      attachments: [...prev.attachments, buildEmptyAttachment(role)],
    }));
  };

  const removeAttachmentSlot = (attId: string) => {
    setForm((prev) => ({
      ...prev,
      attachments: prev.attachments.filter((att) => att.id !== attId),
    }));
  };

  const handleUploadPdfForAttachment = async (attId: string, file: File) => {
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setStatusMessage({ type: 'err', text: 'يرجى اختيار ملف بصيغة PDF فقط.' });
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setStatusMessage({ type: 'err', text: 'حجم ملف PDF يتجاوز الحد الأقصى (20 ميغابايت).' });
      return;
    }

    setUploadingAttId(attId);
    setStatusMessage(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('انتهت جلسة الدخول.');

      const { base64, pageCount } = await readFileAsBase64AndPages(file);
      const uploaded = await uploadAdminExamPdf(token, {
        fileName: file.name,
        contentBase64: base64,
      });

      updateAttachment(attId, {
        sourceType: 'local',
        storagePath: uploaded.storagePath,
        fileName: uploaded.fileName,
        fileSizeBytes: uploaded.fileSizeBytes,
        pageCount,
        isAvailable: true,
      });

      setStatusMessage({
        type: 'ok',
        text: `تم رفع الملف "${uploaded.fileName}" (${formatFileSizeAr(uploaded.fileSizeBytes)}) بنجاح. لا تنسَ الضغط على حفظ الامتحان.`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر رفع ملف PDF.',
      });
    } finally {
      setUploadingAttId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);

    const validation = validateExamDocumentInput(form);
    if (validation.valid === false) {
      setStatusMessage({ type: 'err', text: validation.error });
      return;
    }

    setSaving(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('انتهت جلسة المسؤول.');

      const savedDoc = await saveAdminExamDocumentOnServer(token, form);

      // Persist in Firestore as well (best-effort if offline in emulator, authoritative when online)
      try {
        await adminSaveExamDocument(savedDoc, !editingId);
      } catch (fsErr) {
        console.warn('Firestore sync warning for examDocument:', fsErr);
      }

      await Promise.all([loadDocuments(), refreshCatalog()]);
      setStatusMessage({
        type: 'ok',
        text: editingId
          ? `تم تحديث سجل الامتحان "${savedDoc.title}" بنجاح.`
          : `تمت إضافة "${savedDoc.title}" إلى بنك الفروض والاختبارات.`,
      });
      setEditingId(savedDoc.id);
      setForm(savedDoc);
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر حفظ بيانات الامتحان.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (docId: string) => {
    setDeletingId(docId);
    setStatusMessage(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('انتهت جلسة المسؤول.');
      await deleteAdminExamDocumentOnServer(token, docId);
      try {
        await adminDeleteDoc('examDocuments', docId);
      } catch {
        // Ignore if doc only existed in seed/server registry
      }
      if (editingId === docId) {
        handleResetForm();
      }
      setConfirmDeleteId(null);
      await Promise.all([loadDocuments(), refreshCatalog()]);
      setStatusMessage({ type: 'ok', text: 'تم حذف الوثيقة الامتحانية وملفاتها بنجاح.' });
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر حذف السجل.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#123B5D]">
            إدارة بنك الفروض والاختبارات PDF
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            أضف أو عدّل مواضيع الفروض والاختبارات والامتحانات الرسمية، ارفع ملفات PDF أو أرفق التصحيح
            النموذجي المنفصل وروابط Google Drive.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            to="/exam-documents"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 bg-white rounded-lg text-xs font-bold text-[#123B5D] hover:border-[#123B5D] whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            معاينة الصفحة العامة
          </Link>
          <button
            type="button"
            onClick={handleResetForm}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#123B5D] text-white rounded-lg text-xs font-bold hover:bg-[#0B2740] whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            إضافة اختبار جديد
          </button>
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className={`p-4 rounded-xl border text-sm font-bold flex items-center gap-2 ${
            statusMessage.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-[#006233]'
              : 'bg-red-50 border-red-200 text-[#D21034]'
          }`}
        >
          {statusMessage.type === 'ok' && <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Create / Edit Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-6"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-lg font-extrabold text-[#123B5D]">
            {editingId ? `تعديل سجل الامتحان (${editingId})` : 'إضافة فرض أو اختبار PDF جديد'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={handleResetForm}
              className="text-xs font-bold text-slate-500 hover:text-[#123B5D]"
            >
              إلغاء التعديل والبدء بجديد
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2">
            <label htmlFor="admin-exam-title" className="block text-xs font-bold text-slate-700 mb-1">
              عنوان الامتحان أو الفرض *
            </label>
            <input
              id="admin-exam-title"
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="مثال: اختبار الفصل الأول في الرياضيات — الثالثة ثانوي علوم تجريبية"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="admin-exam-slug" className="block text-xs font-bold text-slate-700 mb-1">
              الرابط المختصر (Slug SEO بالإنجليزية) *
            </label>
            <input
              id="admin-exam-slug"
              type="text"
              required
              dir="ltr"
              value={form.slug}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
                }))
              }
              placeholder="3as-math-term1-2026"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono"
            />
          </div>

          <div>
            <label htmlFor="admin-exam-level" className="block text-xs font-bold text-slate-700 mb-1">
              الطور التعليمي *
            </label>
            <select
              id="admin-exam-level"
              value={form.educationLevel}
              onChange={(e) =>
                setForm((p) => ({ ...p, educationLevel: e.target.value as ExamEducationLevel }))
              }
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              {(Object.keys(EXAM_EDUCATION_LEVEL_LABELS) as ExamEducationLevel[]).map((lvl) => (
                <option key={lvl} value={lvl}>
                  {EXAM_EDUCATION_LEVEL_LABELS[lvl]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="admin-exam-grade" className="block text-xs font-bold text-slate-700 mb-1">
              السنة الدراسية / الشعبة *
            </label>
            <input
              id="admin-exam-grade"
              type="text"
              required
              value={form.gradeLabel}
              onChange={(e) => setForm((p) => ({ ...p, gradeLabel: e.target.value }))}
              placeholder="مثال: الرابعة متوسط (BEM) أو الخامسة ابتدائي"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="admin-exam-subject" className="block text-xs font-bold text-slate-700 mb-1">
              المادة *
            </label>
            <input
              id="admin-exam-subject"
              list="exam-subject-suggestions"
              type="text"
              required
              value={form.subject}
              onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
            <datalist id="exam-subject-suggestions">
              {EXAM_SUBJECTS.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>

          <div>
            <label htmlFor="admin-exam-year" className="block text-xs font-bold text-slate-700 mb-1">
              السنة الدراسية *
            </label>
            <input
              id="admin-exam-year"
              list="exam-year-suggestions"
              type="text"
              required
              value={form.academicYear}
              onChange={(e) => setForm((p) => ({ ...p, academicYear: e.target.value }))}
              placeholder="2025/2026"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
            <datalist id="exam-year-suggestions">
              {EXAM_ACADEMIC_YEARS.map((y) => (
                <option key={y} value={y} />
              ))}
            </datalist>
          </div>

          <div>
            <label htmlFor="admin-exam-term" className="block text-xs font-bold text-slate-700 mb-1">
              الفصل الدراسي *
            </label>
            <select
              id="admin-exam-term"
              value={form.term}
              onChange={(e) => setForm((p) => ({ ...p, term: e.target.value as ExamTerm }))}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              {(Object.keys(EXAM_TERM_LABELS) as ExamTerm[]).map((t) => (
                <option key={t} value={t}>
                  {EXAM_TERM_LABELS[t]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="admin-exam-type" className="block text-xs font-bold text-slate-700 mb-1">
              نوع الوثيقة *
            </label>
            <select
              id="admin-exam-type"
              value={form.examType}
              onChange={(e) =>
                setForm((p) => ({ ...p, examType: e.target.value as ExamDocumentType }))
              }
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              {(Object.keys(EXAM_DOCUMENT_TYPE_LABELS) as ExamDocumentType[]).map((et) => (
                <option key={et} value={et}>
                  {EXAM_DOCUMENT_TYPE_LABELS[et]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="admin-exam-duration" className="block text-xs font-bold text-slate-700 mb-1">
              مدة الامتحان (بالدقائق — اختياري)
            </label>
            <input
              id="admin-exam-duration"
              type="number"
              min={0}
              max={600}
              value={form.durationMinutes ?? ''}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  durationMinutes: e.target.value ? Number(e.target.value) : undefined,
                }))
              }
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="admin-exam-date" className="block text-xs font-bold text-slate-700 mb-1">
              تاريخ النشر
            </label>
            <input
              id="admin-exam-date"
              type="date"
              value={form.publishedDate}
              onChange={(e) => setForm((p) => ({ ...p, publishedDate: e.target.value }))}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>

          <div className="flex items-end pb-2">
            <label className="inline-flex items-center gap-2 cursor-pointer text-sm font-bold text-[#123B5D]">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(e) => setForm((p) => ({ ...p, isPublished: e.target.checked }))}
                className="w-4 h-4 rounded border-slate-300 text-[#006233]"
              />
              <span>منشور للزوار على الموقع</span>
            </label>
          </div>
        </div>

        <div>
          <label htmlFor="admin-exam-desc" className="block text-xs font-bold text-slate-700 mb-1">
            وصف محتوى الامتحان والمحاور المشمولة
          </label>
          <textarea
            id="admin-exam-desc"
            rows={3}
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            placeholder="ملخص لمحاور الامتحان والتمارين والمهارات المستهدفة..."
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
          />
        </div>

        {/* PDF Attachments Section */}
        <div className="border-t border-slate-200 pt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold text-[#123B5D]">
                ملفات PDF المرفقة (موضوع الامتحان والتصحيح النموذجي المنفصل)
              </h3>
              <p className="text-xs text-slate-500">
                ارفع ملفات PDF مباشرة إلى الخادم (حتى 20 م.ب) أو أضف رابط Google Drive / رابط HTTPS مباشر.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => addAttachmentSlot('question_paper')}
                className="px-3 py-1.5 border border-[#123B5D] text-[#123B5D] rounded-lg text-xs font-bold hover:bg-[#123B5D] hover:text-white transition-colors"
              >
                + موضوع امتحان
              </button>
              <button
                type="button"
                onClick={() => addAttachmentSlot('model_answer')}
                className="px-3 py-1.5 bg-[#006233] text-white rounded-lg text-xs font-bold hover:bg-[#004d28] transition-colors"
              >
                + تصحيح نموذجي منفصل
              </button>
              <button
                type="button"
                onClick={() => addAttachmentSlot('supplement')}
                className="px-3 py-1.5 border border-slate-300 text-slate-700 rounded-lg text-xs font-bold hover:border-slate-500 transition-colors"
              >
                + ملحق إضافي
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {form.attachments.map((att, idx) => (
              <div
                key={att.id}
                className={`border rounded-xl p-4 space-y-3 ${
                  att.role === 'model_answer'
                    ? 'bg-emerald-50/40 border-emerald-200'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#123B5D] inline-flex items-center gap-1.5">
                    {att.role === 'model_answer' ? (
                      <FileCheck2 className="w-4 h-4 text-[#006233]" aria-hidden="true" />
                    ) : (
                      <FileText className="w-4 h-4 text-[#123B5D]" aria-hidden="true" />
                    )}
                    مرفق #{idx + 1} — {EXAM_ATTACHMENT_ROLE_LABELS[att.role]}
                  </span>
                  {form.attachments.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeAttachmentSlot(att.id)}
                      className="text-xs font-bold text-[#D21034] hover:underline inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      إزالة المرفق
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">اسم المرفق</label>
                    <input
                      type="text"
                      value={att.title}
                      onChange={(e) => updateAttachment(att.id, { title: e.target.value })}
                      className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">تصنيف الملف</label>
                    <select
                      value={att.role}
                      onChange={(e) =>
                        updateAttachment(att.id, { role: e.target.value as ExamAttachmentRole })
                      }
                      className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs"
                    >
                      <option value="question_paper">موضوع الامتحان (الأسئلة)</option>
                      <option value="model_answer">التصحيح النموذجي (منفصل)</option>
                      <option value="supplement">ملحق إضافي</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">مصدر الملف</label>
                    <select
                      value={att.sourceType}
                      onChange={(e) =>
                        updateAttachment(att.id, { sourceType: e.target.value as ExamPdfSourceType })
                      }
                      className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs"
                    >
                      <option value="local">رفع ملف PDF على الخادم</option>
                      <option value="google_drive">رابط Google Drive</option>
                      <option value="external_url">رابط HTTPS مباشر لملف PDF</option>
                    </select>
                  </div>
                </div>

                {att.sourceType === 'local' ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-lg p-3">
                    <div className="text-xs text-slate-700 space-y-0.5">
                      <p className="font-bold">
                        {att.storagePath
                          ? `الملف المخزن: ${att.fileName || att.storagePath}`
                          : 'لم يتم رفع ملف PDF بعد لهذا المرفق'}
                      </p>
                      {att.fileSizeBytes ? (
                        <p className="text-slate-500 tabular-nums">
                          الحجم: {formatFileSizeAr(att.fileSizeBytes)}
                          {att.pageCount ? ` · عدد الصفحات: ${att.pageCount}` : ''}
                        </p>
                      ) : null}
                    </div>

                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#123B5D] text-white text-xs font-bold rounded-lg hover:bg-[#0B2740] cursor-pointer whitespace-nowrap">
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {uploadingAttId === att.id
                          ? 'جاري الرفع والتحقق...'
                          : att.storagePath
                            ? 'استبدال ملف PDF'
                            : 'رفع ملف PDF'}
                      </span>
                      <input
                        type="file"
                        accept=".pdf,application/pdf"
                        className="sr-only"
                        disabled={uploadingAttId === att.id}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            void handleUploadPdfForAttachment(att.id, file);
                          }
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="md:col-span-2">
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {att.sourceType === 'google_drive'
                          ? 'رابط مشاركة Google Drive'
                          : 'رابط PDF مباشر (HTTPS)'}
                      </label>
                      <input
                        type="url"
                        dir="ltr"
                        value={att.externalUrl ?? ''}
                        onChange={(e) =>
                          updateAttachment(att.id, {
                            externalUrl: e.target.value,
                            fileName: att.fileName || `${form.slug || 'exam'}-${att.role}.pdf`,
                          })
                        }
                        placeholder={
                          att.sourceType === 'google_drive'
                            ? 'https://drive.google.com/file/d/FILE_ID/view?usp=sharing'
                            : 'https://example.com/files/exam-2026.pdf'
                        }
                        className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        عدد الصفحات (اختياري)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={att.pageCount ?? ''}
                        onChange={(e) =>
                          updateAttachment(att.id, {
                            pageCount: e.target.value ? Number(e.target.value) : undefined,
                          })
                        }
                        className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-slate-200">
          <button
            type="submit"
            disabled={saving || Boolean(uploadingAttId)}
            className="px-6 py-2.5 bg-[#006233] text-white text-sm font-bold rounded-lg hover:bg-[#004d28] disabled:opacity-50"
          >
            {saving ? 'جاري الحفظ...' : editingId ? 'حفظ التعديلات' : 'نشر وإضافة الامتحان'}
          </button>
        </div>
      </form>

      {/* Records List */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-extrabold text-[#123B5D]">
            الوثائق المسجلة ({documents.length})
          </h2>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">جاري تحميل السجلات...</div>
        ) : documents.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">لا توجد سجلات مسجلة بعد.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {documents.map((docItem) => (
              <div
                key={docItem.id}
                className="p-4 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-[#123B5D]">
                      {EXAM_EDUCATION_LEVEL_LABELS[docItem.educationLevel]}
                    </span>
                    <span className="text-slate-300">·</span>
                    <span className="text-slate-600">{docItem.gradeLabel}</span>
                    <span className="text-slate-300">·</span>
                    <span className="text-slate-600">{docItem.subject}</span>
                    <span className="text-slate-300">·</span>
                    <span className="text-slate-600">{EXAM_TERM_LABELS[docItem.term]}</span>
                    <span className="text-slate-300">·</span>
                    <span
                      className={`font-bold ${
                        docItem.isPublished ? 'text-[#006233]' : 'text-amber-600'
                      }`}
                    >
                      {docItem.isPublished ? 'منشور' : 'مسودة'}
                    </span>
                  </div>

                  <h3 className="text-sm font-extrabold text-[#123B5D]">{docItem.title}</h3>

                  <p className="text-xs text-slate-500 tabular-nums">
                    {EXAM_DOCUMENT_TYPE_LABELS[docItem.examType]} · {docItem.attachments.length} مرفقات PDF ·{' '}
                    {hasModelAnswer(docItem) ? 'يشمل التصحيح النموذجي' : 'بدون تصحيح نموذجي'} ·{' '}
                    {docItem.downloadCount} تحميل
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link
                    to={`/exam-documents/${docItem.slug}`}
                    className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-bold text-slate-700 hover:border-[#123B5D] hover:text-[#123B5D]"
                  >
                    عرض
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleEdit(docItem)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#123B5D] text-white rounded-lg text-xs font-bold hover:bg-[#0B2740]"
                  >
                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                    تعديل
                  </button>

                  {confirmDeleteId === docItem.id ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={deletingId === docItem.id}
                        onClick={() => void handleDelete(docItem.id)}
                        className="px-3 py-1.5 bg-[#D21034] text-white rounded-lg text-xs font-bold"
                      >
                        {deletingId === docItem.id ? 'جاري الحذف...' : 'تأكيد الحذف'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs text-slate-600"
                      >
                        إلغاء
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(docItem.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 border border-red-200 text-[#D21034] rounded-lg text-xs font-bold hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      حذف
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
