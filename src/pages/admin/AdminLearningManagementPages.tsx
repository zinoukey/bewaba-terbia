import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Eye, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react';
import { SafeImage } from '../../components/common/SafeImage';
import { useAuth } from '../../context/AuthContext';
import { useCatalog } from '../../context/CatalogContext';
import { buildOrdersCsv } from '../../lib/admin-tools';
import { formatDzd } from '../../lib/pricing';
import { isValidSlug } from '../../lib/validation';
import { fetchAdminOrders } from '../../services/api.service';
import {
  adminDeleteDoc,
  adminFetchCollection,
  adminSaveArticle,
  adminSaveCourse,
  adminSaveExam,
  adminSaveLesson,
  adminSaveQuestionWithKey,
} from '../../services/firestore-admin.service';
import {
  ORDER_STATUS_LABELS,
  TARGET_ROLES,
  type Article,
  type Course,
  type DigitalAsset,
  type Exam,
  type Lesson,
  type Order,
  type Question,
  type QuestionKey,
} from '../../types/domain';

const COVER_IMAGE_PRESETS = [
  {
    label: 'شعار بوابة التربية الرسمي',
    url: '/assets/aistudio/___________________9b95d322.png',
  },
  {
    label: 'رموز الرتب التربوية المستهدفة',
    url: '/assets/aistudio/___________________916257de.png',
  },
  {
    label: 'القائد — مسابقة مدير (2016–2024)',
    url: '/assets/aistudio/__________________1_4a3a6743.png',
  },
  {
    label: 'القائد — مدير مدرسة ابتدائية',
    url: '/assets/aistudio/___________________________fc1c861d.png',
  },
  {
    label: 'الدليل — مربي متخصص في الدعم التربوي',
    url: '/assets/aistudio/___________________________________________cf15a95f.png',
  },
  {
    label: 'الدليل — مشرف تربية',
    url: '/assets/aistudio/____________________909dddf1.png',
  },
  {
    label: 'المرشد — مستشار محلل للتوجيه والإرشاد (2016–2024)',
    url: '/assets/aistudio/_________________75cb5c8b.png',
  },
  {
    label: 'غلاف الملتقيات والتكوين التربوي',
    url: '/src/assets/images/article_education_seminar_1795029822190.jpg',
  },
  {
    label: 'غلاف البيداغوجيا والديداكتيك',
    url: '/src/assets/images/book_pedagogy_guide_1795029820040.jpg',
  },
  {
    label: 'غلاف التشريع المدرسي',
    url: '/src/assets/images/book_school_legislation_1795029820063.jpg',
  },
  {
    label: 'غلاف التحضير للمسابقات',
    url: '/src/assets/images/book_teaching_exam_1795029820682.jpg',
  },
  {
    label: 'غلاف المكتبة التربوية الشاملة',
    url: '/src/assets/images/hero_educational_library_1795029818943.jpg',
  },
];

const DIFFICULTY_LABELS: Record<Question['difficulty'], string> = {
  easy: 'سهل',
  medium: 'متوسط',
  hard: 'متقدم',
};

const COURSE_STATUS_LABELS: Record<Course['publicationStatus'], string> = {
  published: 'منشور',
  draft: 'مسودة',
  archived: 'مؤرشف',
};

function downloadCsv(filename: string, csvContent: string) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function AdminQuestionsPage() {
  const { getIdToken } = useAuth();
  const { refreshCatalog } = useCatalog();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [questionKeys, setQuestionKeys] = useState<Record<string, QuestionKey>>({});
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [questionText, setQuestionText] = useState('');
  const [subject, setSubject] = useState('التشريع المدرسي');
  const [targetRole, setTargetRole] = useState<string>(TARGET_ROLES[0]);
  const [difficulty, setDifficulty] = useState<Question['difficulty']>('medium');
  const [sourceReference, setSourceReference] = useState('');
  const [options, setOptions] = useState<string[]>([
    'الخيار الأول',
    'الخيار الثاني',
    'الخيار الثالث',
    'الخيار الرابع',
  ]);
  const [correctIndex, setCorrectIndex] = useState(0);
  const [explanation, setExplanation] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    const token = await getIdToken();
    const [list, keysRes] = await Promise.all([
      adminFetchCollection<Question>('questions').catch(() => []),
      token
        ? fetch('/api/admin/question-keys', {
            headers: { Authorization: `Bearer ${token}` },
          })
            .then((r) => (r.ok ? r.json() : { keys: {} }))
            .catch(() => ({ keys: {} }))
        : Promise.resolve({ keys: {} }),
    ]);
    setQuestions(list);
    setQuestionKeys((keysRes as { keys?: Record<string, QuestionKey> }).keys ?? {});
  }, [getIdToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const resetForm = () => {
    setEditingId(null);
    setQuestionText('');
    setSubject('التشريع المدرسي');
    setTargetRole(TARGET_ROLES[0]);
    setDifficulty('medium');
    setSourceReference('');
    setOptions(['الخيار الأول', 'الخيار الثاني', 'الخيار الثالث', 'الخيار الرابع']);
    setCorrectIndex(0);
    setExplanation('');
    setIsPublished(true);
  };

  const handleStartEdit = (q: Question) => {
    setError(null);
    setSuccess(null);
    const key = questionKeys[q.id];
    const qOptions = q.options.length >= 2 ? [...q.options] : ['', ''];
    setEditingId(q.id);
    setQuestionText(q.questionText);
    setSubject(q.subject);
    setTargetRole(q.targetRole);
    setDifficulty(q.difficulty ?? 'medium');
    setSourceReference(q.sourceReference ?? '');
    setOptions(qOptions);
    const keyIdx = Number(key?.correctAnswerIndex ?? 0);
    setCorrectIndex(keyIdx >= 0 && keyIdx < qOptions.length ? keyIdx : 0);
    setExplanation(key?.explanation ?? '');
    setIsPublished(Boolean(q.isPublished));
  };

  const handleOptionChange = (index: number, value: string) => {
    setOptions((prev) => prev.map((opt, idx) => (idx === index ? value : opt)));
  };

  const handleAddOption = () => {
    if (options.length >= 6) return;
    setOptions((prev) => [...prev, `الخيار ${prev.length + 1}`]);
  };

  const handleRemoveOption = (index: number) => {
    if (options.length <= 2) return;
    setOptions((prev) => prev.filter((_, idx) => idx !== index));
    if (correctIndex === index) {
      setCorrectIndex(0);
    } else if (correctIndex > index) {
      setCorrectIndex((c) => Math.max(0, c - 1));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const token = await getIdToken();
    if (!token) return;

    const cleanOptions = options.map((s) => s.trim()).filter(Boolean);
    if (questionText.trim().length < 4) {
      setError('يجب أن لا يقل نص السؤال عن 4 أحرف.');
      return;
    }
    if (cleanOptions.length < 2 || cleanOptions.length > 6) {
      setError('يجب إدخال ما بين خيارين و6 خيارات غير فارغة.');
      return;
    }
    const safeCorrectIndex = Math.min(Math.max(0, Number(correctIndex)), cleanOptions.length - 1);
    const qId = editingId ?? `q-${Date.now().toString(36)}`;

    setSaving(true);
    try {
      await adminSaveQuestionWithKey(
        {
          id: qId,
          targetRole,
          subject: subject.trim(),
          questionText: questionText.trim(),
          questionType: 'mcq',
          options: cleanOptions,
          difficulty,
          sourceReference: sourceReference.trim() || undefined,
          isPublished,
        },
        { questionId: qId, correctAnswerIndex: safeCorrectIndex, explanation: explanation.trim() },
        token,
      );
      setSuccess(editingId ? 'تم تحديث السؤال ومفتاح التصحيح بنجاح.' : 'تمت إضافة السؤال بنجاح.');
      resetForm();
      await load();
      await refreshCatalog();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ السؤال.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublished = async (q: Question) => {
    setError(null);
    const token = await getIdToken();
    if (!token) return;
    const existingKey = questionKeys[q.id] ?? {
      questionId: q.id,
      correctAnswerIndex: 0,
      explanation: '',
    };
    try {
      await adminSaveQuestionWithKey(
        { ...q, isPublished: !q.isPublished },
        existingKey,
        token,
      );
      await load();
      await refreshCatalog();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تغيير حالة النشر.');
    }
  };

  const filteredQuestions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return questions;
    return questions.filter((item) =>
      `${item.questionText} ${item.subject} ${item.targetRole} ${item.id}`.toLowerCase().includes(q),
    );
  }, [questions, search]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-[#123B5D]">بنك الأسئلة ومفاتيح التصحيح</h1>

      {error && (
        <div role="alert" className="bg-red-50 border border-red-200 text-[#D21034] rounded-lg p-3 text-sm">
          {error}
        </div>
      )}
      {success && (
        <div className="bg-emerald-50 border border-emerald-200 text-[#006233] rounded-lg p-3 text-sm font-medium">
          {success}
        </div>
      )}

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-[#123B5D]">
            {editingId ? `تعديل السؤال (${editingId})` : 'إضافة سؤال جديد'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-bold text-slate-600 hover:underline"
            >
              إلغاء التعديل
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold mb-1">الرتبة المستهدفة</label>
            <select
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              {TARGET_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">المادة / المحور</label>
            <input
              required
              minLength={2}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">مستوى الصعوبة</label>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as Question['difficulty'])}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              <option value="easy">سهل</option>
              <option value="medium">متوسط</option>
              <option value="hard">متقدم</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold mb-1">نص السؤال</label>
          <textarea
            required
            rows={2}
            minLength={4}
            value={questionText}
            onChange={(e) => setQuestionText(e.target.value)}
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-bold">الخيارات (حدد الخيار الصحيح)</label>
            {options.length < 6 && (
              <button
                type="button"
                onClick={handleAddOption}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#2D8FCB] hover:underline"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                إضافة خيار
              </button>
            )}
          </div>
          <div className="space-y-2">
            {options.map((opt, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="correct-answer"
                  aria-label={`تحديد الخيار ${idx + 1} كإجابة صحيحة`}
                  checked={correctIndex === idx}
                  onChange={() => setCorrectIndex(idx)}
                  className="shrink-0"
                />
                <input
                  required
                  value={opt}
                  onChange={(e) => handleOptionChange(idx, e.target.value)}
                  placeholder={`الخيار ${idx + 1}`}
                  className="flex-1 border border-slate-300 rounded-lg px-3 py-1.5 text-sm"
                />
                {options.length > 2 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveOption(idx)}
                    aria-label={`إزالة الخيار ${idx + 1}`}
                    className="p-1.5 text-slate-500 hover:text-[#D21034] rounded"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold mb-1">الشرح البيداغوجي بعد التسليم</label>
            <input
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">المرجع / السند التنظيمي (اختياري)</label>
            <input
              value={sourceReference}
              onChange={(e) => setSourceReference(e.target.value)}
              placeholder="مثال: القانون التوجيهي للتربية الوطنية 08-04"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
            />
            <span>منشور ومتاح في الاختبارات</span>
          </label>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 bg-[#123B5D] text-white text-xs font-bold rounded-lg hover:bg-[#0B2740] disabled:opacity-60"
          >
            {saving ? 'جاري الحفظ...' : editingId ? 'حفظ تعديل السؤال' : 'إضافة السؤال'}
          </button>
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-bold text-[#123B5D]">
            الأسئلة المسجلة ({filteredQuestions.length})
          </span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث في بنك الأسئلة..."
            className="w-full sm:w-64 border border-slate-300 rounded-lg px-3 py-1.5 text-xs"
          />
        </div>
        <div className="divide-y divide-slate-100">
          {filteredQuestions.map((q) => (
            <div key={q.id} className="p-4 flex flex-wrap items-center justify-between gap-4 text-sm">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-bold text-[#123B5D]">{q.questionText}</p>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                      q.isPublished ? 'bg-emerald-50 text-[#006233]' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {q.isPublished ? 'منشور' : 'مسودة'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {q.id} · {q.targetRole} · {q.subject} · {DIFFICULTY_LABELS[q.difficulty ?? 'medium']}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleStartEdit(q)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-[#123B5D] border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  تعديل
                </button>
                <button
                  type="button"
                  onClick={() => void handleTogglePublished(q)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  {q.isPublished ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                      إخفاء
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      نشر
                    </>
                  )}
                </button>
                <button
                  type="button"
                  aria-label={`حذف ${q.id}`}
                  onClick={async () => {
                    await adminDeleteDoc('questions', q.id);
                    if (editingId === q.id) resetForm();
                    await load();
                    await refreshCatalog();
                  }}
                  className="p-1.5 text-[#D21034] hover:bg-red-50 rounded"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminExamsPage() {
  const { refreshCatalog } = useCatalog();
  const [exams, setExams] = useState<Exam[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [questionFilter, setQuestionFilter] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [targetRole, setTargetRole] = useState<string>(TARGET_ROLES[0]);
  const [subject, setSubject] = useState('التشريع المدرسي');
  const [durationMinutes, setDurationMinutes] = useState(15);
  const [selectedQIds, setSelectedQIds] = useState<string[]>([]);
  const [isPublished, setIsPublished] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [ex, qs] = await Promise.all([
      adminFetchCollection<Exam>('exams').catch(() => []),
      adminFetchCollection<Question>('questions').catch(() => []),
    ]);
    setExams(ex);
    setQuestions(qs);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setSlug('');
    setDescription('');
    setTargetRole(TARGET_ROLES[0]);
    setSubject('التشريع المدرسي');
    setDurationMinutes(15);
    setSelectedQIds([]);
    setIsPublished(true);
  };

  const handleStartEdit = (ex: Exam) => {
    setError(null);
    setSuccess(null);
    setEditingId(ex.id);
    setTitle(ex.title);
    setSlug(ex.slug);
    setDescription(ex.description ?? '');
    setTargetRole(ex.targetRole);
    setSubject(ex.subject ?? '');
    setDurationMinutes(Number(ex.durationMinutes || 15));
    setSelectedQIds([...ex.questionIds]);
    setIsPublished(Boolean(ex.isPublished));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const cleanSlug = slug.trim().toLowerCase();
    if (title.trim().length < 3 || !isValidSlug(cleanSlug) || selectedQIds.length === 0) {
      setError('يرجى إدخال عنوان (3 أحرف على الأقل) وslug صالح واختيار سؤال واحد على الأقل.');
      return;
    }
    setSaving(true);
    try {
      await adminSaveExam({
        id: editingId ?? `exam-${cleanSlug}`,
        title: title.trim(),
        slug: cleanSlug,
        description: description.trim(),
        targetRole,
        subject: subject.trim(),
        durationMinutes: Math.min(300, Math.max(1, Number(durationMinutes))),
        questionIds: selectedQIds,
        isPublished,
      });
      setSuccess(editingId ? 'تم تحديث الاختبار بنجاح.' : 'تم إنشاء الاختبار بنجاح.');
      resetForm();
      await load();
      await refreshCatalog();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ الاختبار.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (ex: Exam) => {
    setError(null);
    try {
      await adminSaveExam({ ...ex, isPublished: !ex.isPublished });
      await load();
      await refreshCatalog();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تغيير حالة النشر.');
    }
  };

  const visibleQuestions = useMemo(() => {
    const q = questionFilter.trim().toLowerCase();
    if (!q) return questions;
    return questions.filter((item) =>
      `${item.questionText} ${item.subject} ${item.targetRole}`.toLowerCase().includes(q),
    );
  }, [questions, questionFilter]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-[#123B5D]">إدارة الاختبارات التفاعلية</h1>
      {error && <div role="alert" className="bg-red-50 text-[#D21034] p-3 rounded-lg text-sm">{error}</div>}
      {success && <div className="bg-emerald-50 text-[#006233] p-3 rounded-lg text-sm font-medium">{success}</div>}

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-[#123B5D]">
            {editingId ? `تعديل الاختبار (${editingId})` : 'إنشاء اختبار جديد'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-bold text-slate-600 hover:underline"
            >
              إلغاء التعديل
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold mb-1">عنوان الاختبار</label>
            <input required minLength={3} value={title} onChange={(e) => setTitle(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Slug</label>
            <input required dir="ltr" value={slug} onChange={(e) => setSlug(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono text-left" />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">المدة (دقيقة)</label>
            <input type="number" min={1} max={300} value={durationMinutes} onChange={(e) => setDurationMinutes(Number(e.target.value))} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm tabular-nums" />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold mb-1">الرتبة المستهدفة</label>
            <select value={targetRole} onChange={(e) => setTargetRole(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white">
              {TARGET_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">المادة</label>
            <input value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold mb-1">الوصف</label>
          <input value={description} onChange={(e) => setDescription(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold">اختر الأسئلة المدرجة ({selectedQIds.length})</p>
            <input
              type="search"
              value={questionFilter}
              onChange={(e) => setQuestionFilter(e.target.value)}
              placeholder="تصفية الأسئلة..."
              className="border border-slate-300 rounded-lg px-2.5 py-1 text-xs w-56"
            />
          </div>
          <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-lg p-3 space-y-1.5 text-xs">
            {visibleQuestions.map((q) => (
              <label key={q.id} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedQIds.includes(q.id)}
                  onChange={(e) =>
                    setSelectedQIds((prev) =>
                      e.target.checked ? [...prev, q.id] : prev.filter((x) => x !== q.id),
                    )
                  }
                />
                <span>{q.questionText}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
            />
            <span>اختبار منشور للزوار</span>
          </label>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 bg-[#123B5D] text-white text-xs font-bold rounded-lg hover:bg-[#0B2740] disabled:opacity-60"
          >
            {saving ? 'جاري الحفظ...' : editingId ? 'حفظ تعديل الاختبار' : 'إنشاء الاختبار'}
          </button>
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {exams.map((ex) => (
          <div key={ex.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-bold text-[#123B5D]">{ex.title}</p>
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                    ex.isPublished ? 'bg-emerald-50 text-[#006233]' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {ex.isPublished ? 'منشور' : 'مسودة'}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {ex.targetRole} · {ex.questionIds.length} أسئلة · {ex.durationMinutes} دقيقة
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleStartEdit(ex)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-[#123B5D] border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                تعديل
              </button>
              <button
                type="button"
                onClick={() => void handleTogglePublish(ex)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                {ex.isPublished ? 'تحويل لمسودة' : 'نشر'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await adminDeleteDoc('exams', ex.id);
                  if (editingId === ex.id) resetForm();
                  await load();
                  await refreshCatalog();
                }}
                className="p-1.5 text-[#D21034] hover:bg-red-50 rounded"
                aria-label={`حذف ${ex.title}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminCoursesPage() {
  const { refreshCatalog } = useCatalog();
  const [courses, setCourses] = useState<Course[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [targetRole, setTargetRole] = useState<string>(TARGET_ROLES[0]);
  const [price, setPrice] = useState(0);
  const [coverImage, setCoverImage] = useState(COVER_IMAGE_PRESETS[0].url);
  const [publicationStatus, setPublicationStatus] =
    useState<Course['publicationStatus']>('published');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    const list = await adminFetchCollection<Course>('courses').catch(() => []);
    setCourses(list);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setSlug('');
    setDescription('');
    setTargetRole(TARGET_ROLES[0]);
    setPrice(0);
    setCoverImage(COVER_IMAGE_PRESETS[0].url);
    setPublicationStatus('published');
  };

  const handleStartEdit = (c: Course) => {
    setError(null);
    setSuccess(null);
    setEditingId(c.id);
    setTitle(c.title);
    setSlug(c.slug);
    setDescription(c.description ?? '');
    setTargetRole(c.targetRole);
    setPrice(Number(c.price ?? 0));
    setCoverImage(c.coverImage || COVER_IMAGE_PRESETS[0].url);
    setPublicationStatus(c.publicationStatus);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const cleanSlug = slug.trim().toLowerCase();
    if (title.trim().length < 3 || !isValidSlug(cleanSlug)) {
      setError('يرجى إدخال عنوان (3 أحرف على الأقل) وSlug صالح.');
      return;
    }
    setSaving(true);
    try {
      await adminSaveCourse({
        id: editingId ?? `course-${cleanSlug}`,
        title: title.trim(),
        slug: cleanSlug,
        description: description.trim(),
        coverImage: coverImage.trim() || COVER_IMAGE_PRESETS[0].url,
        targetRole,
        price: Math.max(0, Number(price)),
        publicationStatus,
      });
      setSuccess(editingId ? 'تم تحديث المسار التكويني بنجاح.' : 'تم حفظ المسار التكويني بنجاح.');
      resetForm();
      await load();
      await refreshCatalog();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ المسار.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickToggleStatus = async (c: Course) => {
    setError(null);
    const nextStatus: Course['publicationStatus'] =
      c.publicationStatus === 'published' ? 'draft' : 'published';
    try {
      await adminSaveCourse({ ...c, publicationStatus: nextStatus });
      await load();
      await refreshCatalog();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحديث الحالة.');
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-[#123B5D]">إدارة المسارات التكوينية</h1>
      {error && <div role="alert" className="bg-red-50 text-[#D21034] p-3 rounded-lg text-sm">{error}</div>}
      {success && <div className="bg-emerald-50 text-[#006233] p-3 rounded-lg text-sm font-medium">{success}</div>}

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-[#123B5D]">
            {editingId ? `تعديل المسار (${editingId})` : 'إضافة مسار تكويني جديد'}
          </h2>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-xs font-bold text-slate-600 hover:underline">
              إلغاء التعديل
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold mb-1">عنوان المسار</label>
            <input required minLength={3} placeholder="عنوان المسار" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Slug</label>
            <input required dir="ltr" placeholder="course-slug" value={slug} onChange={(e) => setSlug(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono text-left" />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">الرتبة المستهدفة</label>
            <select value={targetRole} onChange={(e) => setTargetRole(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white">
              {TARGET_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold mb-1">السعر (دج — 0 للمجاني)</label>
            <input
              type="number"
              min={0}
              max={1000000}
              value={price}
              onChange={(e) => setPrice(Number(e.target.value))}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">حالة النشر</label>
            <select
              value={publicationStatus}
              onChange={(e) => setPublicationStatus(e.target.value as Course['publicationStatus'])}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              <option value="published">منشور</option>
              <option value="draft">مسودة</option>
              <option value="archived">مؤرشف</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">اختيار غلاف جاهز</label>
            <select
              value={COVER_IMAGE_PRESETS.some((p) => p.url === coverImage) ? coverImage : ''}
              onChange={(e) => {
                if (e.target.value) setCoverImage(e.target.value);
              }}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              <option value="">رابط مخصص...</option>
              {COVER_IMAGE_PRESETS.map((preset) => (
                <option key={preset.url} value={preset.url}>
                  {preset.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold mb-1">رابط صورة الغلاف</label>
          <input
            dir="ltr"
            value={coverImage}
            onChange={(e) => setCoverImage(e.target.value)}
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono text-left"
          />
        </div>

        <div>
          <label className="block text-xs font-bold mb-1">وصف المسار</label>
          <textarea rows={2} placeholder="وصف المسار..." value={description} onChange={(e) => setDescription(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 bg-[#123B5D] text-white text-xs font-bold rounded-lg hover:bg-[#0B2740] disabled:opacity-60"
        >
          {saving ? 'جاري الحفظ...' : editingId ? 'حفظ تعديلات المسار' : 'حفظ المسار'}
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {courses.map((c) => (
          <div key={c.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-bold text-[#123B5D]">{c.title}</p>
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                    c.publicationStatus === 'published'
                      ? 'bg-emerald-50 text-[#006233]'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {COURSE_STATUS_LABELS[c.publicationStatus]}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {c.id} · {c.targetRole} · {c.price > 0 ? formatDzd(c.price) : 'مجاني'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleStartEdit(c)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-[#123B5D] border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                تعديل
              </button>
              <button
                type="button"
                onClick={() => void handleQuickToggleStatus(c)}
                className="px-2.5 py-1.5 text-xs font-bold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                {c.publicationStatus === 'published' ? 'تحويل لمسودة' : 'نشر'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await adminDeleteDoc('courses', c.id);
                  if (editingId === c.id) resetForm();
                  await load();
                  await refreshCatalog();
                }}
                className="p-1.5 text-[#D21034] hover:bg-red-50 rounded"
                aria-label={`حذف ${c.title}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminLessonsPage() {
  const { refreshCatalog, digitalLibrary } = useCatalog();
  const [courses, setCourses] = useState<Course[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [assets, setAssets] = useState<DigitalAsset[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [courseId, setCourseId] = useState('');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [displayOrder, setDisplayOrder] = useState(1);
  const [resourceIds, setResourceIds] = useState<string[]>([]);
  const [isPublished, setIsPublished] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [cs, ls, da] = await Promise.all([
      adminFetchCollection<Course>('courses').catch(() => []),
      adminFetchCollection<Lesson>('lessons').catch(() => []),
      adminFetchCollection<DigitalAsset>('digitalAssets').catch(() => []),
    ]);
    setCourses(cs);
    setLessons(ls.sort((a, b) => a.displayOrder - b.displayOrder));
    setAssets(da.length > 0 ? da : digitalLibrary);
    if (cs.length > 0 && !courseId) setCourseId(cs[0].id);
  }, [courseId, digitalLibrary]);

  useEffect(() => {
    void load();
  }, [load]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setContent('');
    setDisplayOrder(1);
    setResourceIds([]);
    setIsPublished(true);
    if (courses.length > 0) setCourseId(courses[0].id);
  };

  const handleStartEdit = (l: Lesson) => {
    setError(null);
    setSuccess(null);
    setEditingId(l.id);
    setCourseId(l.courseId);
    setTitle(l.title);
    setContent(l.content);
    setDisplayOrder(Number(l.displayOrder ?? 1));
    setResourceIds(Array.isArray(l.resourceIds) ? [...l.resourceIds] : []);
    setIsPublished(Boolean(l.isPublished));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!courseId || title.trim().length < 2 || content.trim().length < 2) {
      setError('يرجى اختيار المسار التكويني وإدخال عنوان ومحتوى الدرس.');
      return;
    }
    setSaving(true);
    try {
      await adminSaveLesson({
        id: editingId ?? `lesson-${Date.now().toString(36)}`,
        courseId,
        title: title.trim(),
        content: content.trim(),
        resourceIds: resourceIds.slice(0, 20),
        displayOrder: Math.max(0, Number(displayOrder)),
        isPublished,
      });
      setSuccess(editingId ? 'تم تحديث الدرس بنجاح.' : 'تمت إضافة الدرس بنجاح.');
      resetForm();
      await load();
      await refreshCatalog();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ الدرس.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublished = async (l: Lesson) => {
    setError(null);
    try {
      await adminSaveLesson({ ...l, isPublished: !l.isPublished });
      await load();
      await refreshCatalog();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تغيير حالة الدرس.');
    }
  };

  const courseNameById = new Map(courses.map((c) => [c.id, c.title]));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-[#123B5D]">إدارة الدروس التكوينية</h1>
      {error && <div role="alert" className="bg-red-50 text-[#D21034] p-3 rounded-lg text-sm">{error}</div>}
      {success && <div className="bg-emerald-50 text-[#006233] p-3 rounded-lg text-sm font-medium">{success}</div>}

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-[#123B5D]">
            {editingId ? `تعديل الدرس (${editingId})` : 'إضافة درس جديد'}
          </h2>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-xs font-bold text-slate-600 hover:underline">
              إلغاء التعديل
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold mb-1">المسار التكويني</label>
            <select
              value={courseId}
              disabled={Boolean(editingId)}
              onChange={(e) => setCourseId(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white disabled:bg-slate-100"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">عنوان الدرس</label>
            <input required minLength={2} placeholder="عنوان الدرس" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">الترتيب</label>
            <input type="number" min={0} max={1000} value={displayOrder} onChange={(e) => setDisplayOrder(Number(e.target.value))} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm tabular-nums" />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold mb-1">محتوى الدرس المكتوب</label>
          <textarea required minLength={2} rows={4} placeholder="محتوى الدرس المكتوب..." value={content} onChange={(e) => setContent(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
        </div>

        {assets.length > 0 && (
          <div>
            <p className="text-xs font-bold mb-2">
              الموارد الرقمية المرفقة ({resourceIds.length})
            </p>
            <div className="max-h-36 overflow-y-auto border border-slate-200 rounded-lg p-3 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
              {assets.map((asset) => (
                <label key={asset.id} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={resourceIds.includes(asset.id)}
                    onChange={(e) =>
                      setResourceIds((prev) =>
                        e.target.checked
                          ? [...prev, asset.id].slice(0, 20)
                          : prev.filter((id) => id !== asset.id),
                      )
                    }
                  />
                  <span className="truncate">{asset.title}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
            />
            <span>درس منشور</span>
          </label>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 bg-[#123B5D] text-white text-xs font-bold rounded-lg hover:bg-[#0B2740] disabled:opacity-60"
          >
            {saving ? 'جاري الحفظ...' : editingId ? 'حفظ تعديل الدرس' : 'إضافة الدرس'}
          </button>
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {lessons.map((l) => (
          <div key={l.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-bold text-[#123B5D]">{l.title}</p>
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                    l.isPublished ? 'bg-emerald-50 text-[#006233]' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {l.isPublished ? 'منشور' : 'مسودة'}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {courseNameById.get(l.courseId) ?? l.courseId} · الترتيب: {l.displayOrder} · مرفقات: {(l.resourceIds ?? []).length}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleStartEdit(l)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-[#123B5D] border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                تعديل
              </button>
              <button
                type="button"
                onClick={() => void handleTogglePublished(l)}
                className="px-2.5 py-1.5 text-xs font-bold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                {l.isPublished ? 'إخفاء' : 'نشر'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await adminDeleteDoc('lessons', l.id);
                  if (editingId === l.id) resetForm();
                  await load();
                  await refreshCatalog();
                }}
                className="p-1.5 text-[#D21034] hover:bg-red-50 rounded"
                aria-label={`حذف ${l.title}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminArticlesPage() {
  const { refreshCatalog } = useCatalog();
  const [articles, setArticles] = useState<Article[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [category, setCategory] = useState('التشريع المدرسي');
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [sourceReference, setSourceReference] = useState('');
  const [coverImage, setCoverImage] = useState(COVER_IMAGE_PRESETS[0].url);
  const [publicationStatus, setPublicationStatus] =
    useState<Article['publicationStatus']>('published');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    const list = await adminFetchCollection<Article>('articles').catch(() => []);
    setArticles(list);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setSlug('');
    setCategory('التشريع المدرسي');
    setExcerpt('');
    setContent('');
    setSourceReference('');
    setCoverImage(COVER_IMAGE_PRESETS[0].url);
    setPublicationStatus('published');
  };

  const handleStartEdit = (a: Article) => {
    setError(null);
    setSuccess(null);
    setEditingId(a.id);
    setTitle(a.title);
    setSlug(a.slug);
    setCategory(a.category);
    setExcerpt(a.excerpt);
    setContent(a.content);
    setSourceReference(a.sourceReference ?? '');
    setCoverImage(a.coverImage || COVER_IMAGE_PRESETS[0].url);
    setPublicationStatus(a.publicationStatus);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const cleanSlug = slug.trim().toLowerCase();
    if (title.trim().length < 3 || !isValidSlug(cleanSlug) || content.trim().length < 10) {
      setError('يرجى إدخال عنوان وSlug صالح ومحتوى مقال لا يقل عن 10 أحرف.');
      return;
    }
    setSaving(true);
    try {
      await adminSaveArticle({
        id: editingId ?? `art-${cleanSlug}`,
        title: title.trim(),
        slug: cleanSlug,
        category: category.trim(),
        excerpt: excerpt.trim(),
        content: content.trim(),
        sourceReference: sourceReference.trim(),
        coverImage: coverImage.trim() || COVER_IMAGE_PRESETS[0].url,
        publicationStatus,
        publishedAt: new Date().toISOString(),
      });
      setSuccess(editingId ? 'تم تحديث المقال بنجاح.' : 'تم حفظ المقال بنجاح.');
      resetForm();
      await load();
      await refreshCatalog();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ المقال.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (a: Article) => {
    setError(null);
    const nextStatus: Article['publicationStatus'] =
      a.publicationStatus === 'published' ? 'draft' : 'published';
    try {
      await adminSaveArticle({ ...a, publicationStatus: nextStatus });
      await load();
      await refreshCatalog();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تغيير حالة المقال.');
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-[#123B5D]">إدارة المواضيع والمقالات التربوية</h1>
      {error && <div role="alert" className="bg-red-50 text-[#D21034] p-3 rounded-lg text-sm">{error}</div>}
      {success && <div className="bg-emerald-50 text-[#006233] p-3 rounded-lg text-sm font-medium">{success}</div>}

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-[#123B5D]">
            {editingId ? `تعديل الموضوع (${editingId})` : 'إضافة موضوع أو مقال جديد'}
          </h2>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-xs font-bold text-slate-600 hover:underline">
              إلغاء التعديل
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold mb-1">عنوان الموضوع / المقال</label>
            <input required minLength={3} placeholder="عنوان الموضوع أو المقال" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Slug</label>
            <input required dir="ltr" placeholder="article-slug" value={slug} onChange={(e) => setSlug(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono text-left" />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">التصنيف</label>
            <input
              required
              minLength={2}
              list="article-category-presets"
              placeholder="التصنيف"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
            <datalist id="article-category-presets">
              <option value="مسابقات التوظيف" />
              <option value="مسابقات الترقية" />
              <option value="التشريع المدرسي" />
              <option value="البيداغوجيا والديداكتيك" />
              <option value="التسيير الإداري والمالي" />
            </datalist>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold mb-1">حالة النشر</label>
            <select
              value={publicationStatus}
              onChange={(e) => setPublicationStatus(e.target.value as Article['publicationStatus'])}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              <option value="published">منشور</option>
              <option value="draft">مسودة</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">اختيار غلاف جاهز</label>
            <select
              value={COVER_IMAGE_PRESETS.some((p) => p.url === coverImage) ? coverImage : ''}
              onChange={(e) => {
                if (e.target.value) setCoverImage(e.target.value);
              }}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              <option value="">رابط مخصص...</option>
              {COVER_IMAGE_PRESETS.map((preset) => (
                <option key={preset.url} value={preset.url}>
                  {preset.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">المرجع / المصدر</label>
            <input placeholder="المرجع / المصدر" value={sourceReference} onChange={(e) => setSourceReference(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
          <div className="sm:col-span-10">
            <label className="block text-xs font-bold mb-1">رابط صورة الغلاف</label>
            <input dir="ltr" value={coverImage} onChange={(e) => setCoverImage(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono text-left" />
          </div>
          <div className="sm:col-span-2 flex justify-center">
            <div className="w-16 h-16 rounded-lg border border-slate-200 bg-white p-1 overflow-hidden">
              <SafeImage src={coverImage} alt="معاينة الغلاف" className="w-full h-full object-contain" />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold mb-1">مقتطف مختصر</label>
          <input required minLength={2} placeholder="مقتطف مختصر" value={excerpt} onChange={(e) => setExcerpt(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
        </div>

        <div>
          <label className="block text-xs font-bold mb-1">نص الموضوع / المقال</label>
          <textarea required minLength={10} rows={5} placeholder="نص الموضوع أو المقال..." value={content} onChange={(e) => setContent(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 bg-[#123B5D] text-white text-xs font-bold rounded-lg hover:bg-[#0B2740] disabled:opacity-60"
        >
          {saving ? 'جاري الحفظ...' : editingId ? 'حفظ تعديلات الموضوع' : 'حفظ الموضوع'}
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {articles.map((a) => (
          <div key={a.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-bold text-[#123B5D]">{a.title}</p>
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                    a.publicationStatus === 'published'
                      ? 'bg-emerald-50 text-[#006233]'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {a.publicationStatus === 'published' ? 'منشور' : 'مسودة'}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">{a.category} · {a.slug}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleStartEdit(a)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-[#123B5D] border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                تعديل
              </button>
              <button
                type="button"
                onClick={() => void handleToggleStatus(a)}
                className="px-2.5 py-1.5 text-xs font-bold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                {a.publicationStatus === 'published' ? 'تحويل لمسودة' : 'نشر'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await adminDeleteDoc('articles', a.id);
                  if (editingId === a.id) resetForm();
                  await load();
                  await refreshCatalog();
                }}
                className="p-1.5 text-[#D21034] hover:bg-red-50 rounded"
                aria-label={`حذف ${a.title}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminReportsPage() {
  const { getIdToken } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [messages, setMessages] = useState<Array<{ id: string; name: string; subject: string; message: string; createdAt: string }>>([]);

  useEffect(() => {
    getIdToken().then(async (token) => {
      if (!token) return;
      const [ordData, msgRes] = await Promise.all([
        fetchAdminOrders(token).catch(() => ({ orders: [] })),
        fetch('/api/admin/contact-messages', {
          headers: { Authorization: `Bearer ${token}` },
        })
          .then((r) => (r.ok ? r.json() : { messages: [] }))
          .catch(() => ({ messages: [] })),
      ]);
      setOrders(ordData.orders);
      setMessages(msgRes.messages ?? []);
    });
  }, [getIdToken]);

  const byWilaya = new Map<string, { count: number; total: number }>();
  for (const o of orders) {
    if (o.orderStatus === 'cancelled') continue;
    const prev = byWilaya.get(o.wilaya) ?? { count: 0, total: 0 };
    prev.count += 1;
    prev.total += o.totalAmount;
    byWilaya.set(o.wilaya, prev);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-[#123B5D]">التقارير والرسائل الواردة</h1>
        <button
          type="button"
          disabled={orders.length === 0}
          onClick={() =>
            downloadCsv(
              `bewaba-orders-report-${new Date().toISOString().slice(0, 10)}.csv`,
              buildOrdersCsv(orders),
            )
          }
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#006233] text-white text-xs font-bold rounded-lg hover:bg-[#004d28] disabled:opacity-50"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          تصدير التقرير (CSV · {orders.length})
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-extrabold text-[#123B5D] mb-4">ملخص الطلبات حسب الولاية</h2>
          {byWilaya.size === 0 ? (
            <p className="text-xs text-slate-500">لا توجد طلبات مسجلة بعد.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-xs">
              {Array.from(byWilaya.entries()).map(([wilaya, stat]) => (
                <li key={wilaya} className="py-2.5 flex justify-between">
                  <span className="font-bold">{wilaya}</span>
                  <span className="tabular-nums">
                    {stat.count} طلب · {formatDzd(stat.total)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-extrabold text-[#123B5D] mb-4">ملخص الحالات</h2>
          <ul className="divide-y divide-slate-100 text-xs">
            {(Object.keys(ORDER_STATUS_LABELS) as Array<keyof typeof ORDER_STATUS_LABELS>).map((st) => (
              <li key={st} className="py-2 flex justify-between">
                <span>{ORDER_STATUS_LABELS[st]}</span>
                <span className="font-bold tabular-nums">
                  {orders.filter((o) => o.orderStatus === st).length}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-base font-extrabold text-[#123B5D] mb-4">رسائل صفحة اتصل بنا</h2>
        {messages.length === 0 ? (
          <p className="text-xs text-slate-500">لا توجد رسائل واردة حالياً.</p>
        ) : (
          <div className="divide-y divide-slate-100 space-y-3">
            {messages.map((m) => (
              <div key={m.id} className="pt-3 first:pt-0 text-sm">
                <div className="flex justify-between text-xs text-slate-500 mb-1">
                  <strong className="text-[#123B5D]">{m.name} — {m.subject}</strong>
                  <span className="font-mono">{m.createdAt.slice(0, 16)}</span>
                </div>
                <p className="text-xs text-slate-700">{m.message}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
