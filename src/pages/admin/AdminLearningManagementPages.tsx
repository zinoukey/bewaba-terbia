import { useCallback, useEffect, useState } from 'react';
import { Download, Pencil, Trash2 } from 'lucide-react';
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
} from '../../services/firestore-admin.service';
import {
  ORDER_STATUS_LABELS,
  type Article,
  type Order,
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
