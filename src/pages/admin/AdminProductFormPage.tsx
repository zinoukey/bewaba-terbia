import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FolderPlus, Plus } from 'lucide-react';
import { SafeImage } from '../../components/common/SafeImage';
import { useCatalog } from '../../context/CatalogContext';
import { computeAvailability } from '../../lib/pricing';
import { isValidSlug } from '../../lib/validation';
import {
  adminEnsureDefaultCategories,
  adminFetchCollection,
  adminSaveProduct,
  adminUpsertCategory,
} from '../../services/firestore-admin.service';
import {
  EXAM_TYPES,
  TARGET_ROLES,
  type Category,
  type Product,
  type ProductFormat,
} from '../../types/domain';

const PRODUCT_COVER_PRESETS = [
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
    label: 'رموز الرتب التربوية المستهدفة',
    url: '/assets/aistudio/___________________916257de.png',
  },
  {
    label: 'شعار بوابة التربية الرسمي',
    url: '/assets/aistudio/___________________9b95d322.png',
  },
  {
    label: 'كتاب التحضير لمسابقات التعليم',
    url: '/src/assets/images/book_teaching_exam_1795029820682.jpg',
  },
  {
    label: 'كتاب التشريع المدرسي',
    url: '/src/assets/images/book_school_legislation_1795029820063.jpg',
  },
  {
    label: 'كتاب البيداغوجيا والديداكتيك',
    url: '/src/assets/images/book_pedagogy_guide_1795029820040.jpg',
  },
  {
    label: 'غلاف الملتقيات والتكوين التربوي',
    url: '/src/assets/images/article_education_seminar_1795029822190.jpg',
  },
];

export function AdminProductFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { refreshCatalog } = useCatalog();

  const [categories, setCategories] = useState<Category[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [seedingCategories, setSeedingCategories] = useState(false);
  const [existingCreatedAt, setExistingCreatedAt] = useState<unknown>(undefined);
  const [existingSalesCount, setExistingSalesCount] = useState<number>(0);

  const [showQuickCat, setShowQuickCat] = useState(false);
  const [quickCatName, setQuickCatName] = useState('');
  const [quickCatSlug, setQuickCatSlug] = useState('');
  const [quickCatBusy, setQuickCatBusy] = useState(false);

  const [docId, setDocId] = useState('');
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [coverImage, setCoverImage] = useState(PRODUCT_COVER_PRESETS[0].url);
  const [extraGalleryText, setExtraGalleryText] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [targetRole, setTargetRole] = useState<string>(TARGET_ROLES[0]);
  const [examType, setExamType] = useState<string>(EXAM_TYPES[0]);
  const [format, setFormat] = useState<ProductFormat>('physical');
  const [price, setPrice] = useState(1500);
  const [stockQuantity, setStockQuantity] = useState(10);
  const [edition, setEdition] = useState('طبعة 2026');
  const [pageCount, setPageCount] = useState(250);
  const [digitalAssetId, setDigitalAssetId] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [isFeatured, setIsFeatured] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [catNotice, setCatNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadFormData() {
      setCategoriesLoading(true);
      try {
        const [rawCats, prods] = await Promise.all([
          adminFetchCollection<Category>('categories').catch(() => []),
          isEdit ? adminFetchCollection<Product>('products').catch(() => []) : Promise.resolve([]),
        ]);

        let cats = [...rawCats].sort((a, b) => a.displayOrder - b.displayOrder);
        if (cats.length === 0) {
          try {
            const seeded = await adminEnsureDefaultCategories();
            cats = [...seeded].sort((a, b) => a.displayOrder - b.displayOrder);
            if (active && cats.length > 0) {
              setCatNotice('تمت إضافة التصنيفات الافتراضية تلقائياً (مسابقات التوظيف، مسابقات الترقية، وغيرها).');
              await refreshCatalog();
            }
          } catch {
            // Leave empty if permissions/network fail so manual button/inline form shows
          }
        }

        if (!active) return;
        setCategories(cats);
        if (cats.length > 0 && !categoryId) {
          setCategoryId(cats[0].id);
        }

        if (isEdit && id) {
          const found = prods.find((p) => p.id === id);
          if (found) {
            setDocId(found.id);
            setTitle(found.title);
            setSlug(found.slug);
            setShortDescription(found.shortDescription);
            setDescription(found.description);
            setCoverImage(found.coverImage);
            const extraImages = (found.gallery ?? []).filter((g) => g && g !== found.coverImage);
            setExtraGalleryText(extraImages.join('\n'));
            setCategoryId(found.categoryId);
            setTargetRole(found.targetRole);
            setExamType(found.examType);
            setFormat(found.format);
            setPrice(found.price);
            setStockQuantity(found.stockQuantity);
            setEdition(found.edition);
            setPageCount(found.pageCount);
            setDigitalAssetId(found.digitalAssetId ?? '');
            setIsPublished(found.isPublished);
            setIsFeatured(found.isFeatured);
            setExistingCreatedAt(found.createdAt);
            setExistingSalesCount(found.salesCount ?? 0);
          }
        }
      } finally {
        if (active) setCategoriesLoading(false);
      }
    }
    void loadFormData();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isEdit]);

  const handleSeedDefaultCategories = async () => {
    setError(null);
    setCatNotice(null);
    setSeedingCategories(true);
    try {
      const updated = await adminEnsureDefaultCategories(categories.map((c) => c.id));
      const sorted = [...updated].sort((a, b) => a.displayOrder - b.displayOrder);
      setCategories(sorted);
      if (sorted.length > 0 && !categoryId) {
        setCategoryId(sorted[0].id);
      }
      await refreshCatalog();
      setCatNotice('تمت تهيئة التصنيفات الافتراضية بنجاح (بما فيها مسابقات التوظيف ومسابقات الترقية).');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إضافة التصنيفات الافتراضية.');
    } finally {
      setSeedingCategories(false);
    }
  };

  const handleQuickAddCategory = async () => {
    setError(null);
    setCatNotice(null);
    const cleanName = quickCatName.trim();
    const cleanSlug = quickCatSlug.trim().toLowerCase();
    if (cleanName.length < 2 || !isValidSlug(cleanSlug)) {
      setError('لإضافة تصنيف سريع، أدخل اسماً صالحاً ورابط Slug إنجليزياً (أحرف صغيرة وشرطات).');
      return;
    }
    setQuickCatBusy(true);
    try {
      const newCat: Category = {
        id: `cat-${cleanSlug}`,
        name: cleanName,
        slug: cleanSlug,
        description: '',
        displayOrder: categories.length + 1,
        isActive: true,
      };
      await adminUpsertCategory(newCat);
      const updated = await adminFetchCollection<Category>('categories');
      const sorted = [...updated].sort((a, b) => a.displayOrder - b.displayOrder);
      setCategories(sorted);
      setCategoryId(newCat.id);
      setQuickCatName('');
      setQuickCatSlug('');
      setShowQuickCat(false);
      await refreshCatalog();
      setCatNotice(`تمت إضافة التصنيف "${newCat.name}" وتحديده تلقائياً.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إضافة التصنيف.');
    } finally {
      setQuickCatBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (title.trim().length < 2) {
      setError('يجب أن لا يقل عنوان المنتج عن حرفين.');
      return;
    }
    const cleanSlug = slug.trim().toLowerCase();
    if (!isValidSlug(cleanSlug)) {
      setError('الرابط (Slug) يجب أن يحتوي على أحرف إنجليزية صغيرة وأرقام وشرطات فقط.');
      return;
    }
    if (!categoryId) {
      setError('يرجى اختيار التصنيف أو إضافة تصنيف جديد أولاً.');
      return;
    }

    const finalId = isEdit ? id! : `prod-${cleanSlug.slice(0, 40)}-${Date.now().toString(36)}`;
    const extraImages = extraGalleryText
      .split('\n')
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && s !== coverImage.trim());
    const galleryList = Array.from(
      new Set([coverImage.trim(), ...extraImages].filter(Boolean)),
    ).slice(0, 10);

    setSaving(true);
    try {
      await adminSaveProduct(
        {
          id: finalId,
          title: title.trim(),
          slug: cleanSlug,
          shortDescription: shortDescription.trim(),
          description: description.trim(),
          coverImage: coverImage.trim(),
          gallery: galleryList,
          categoryId,
          targetRole,
          examType,
          format,
          price: Number(price),
          stockQuantity: format === 'digital' ? 999 : Number(stockQuantity),
          availability: computeAvailability({
            format,
            stockQuantity: format === 'digital' ? 999 : Number(stockQuantity),
          }),
          edition,
          pageCount: Number(pageCount),
          digitalAssetId: digitalAssetId.trim() || undefined,
          isPublished,
          isFeatured,
          salesCount: isEdit ? existingSalesCount : 0,
        },
        !isEdit,
        existingCreatedAt,
      );
      await refreshCatalog();
      navigate('/admin/products');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ المنتج.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-[#123B5D]">
          {isEdit ? `تعديل المنتج (${docId})` : 'إضافة منتج جديد'}
        </h1>
        <Link to="/admin/products" className="text-xs font-bold text-slate-600 hover:text-[#123B5D]">
          العودة للمنتجات
        </Link>
      </div>

      {catNotice && (
        <div className="bg-emerald-50 border border-emerald-200 text-[#006233] rounded-lg p-3.5 text-xs font-medium">
          {catNotice}
        </div>
      )}

      {!categoriesLoading && categories.length === 0 && (
        <div className="bg-amber-50 border border-amber-200 text-amber-950 rounded-lg p-4 text-xs space-y-3">
          <p className="font-bold">
            لا توجد تصنيفات في Firestore بعد. يمكنك إضافتها الآن بضغطة زر أو من صفحة التصنيفات:
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={seedingCategories}
              onClick={() => void handleSeedDefaultCategories()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#123B5D] text-white font-bold rounded-lg hover:bg-[#0B2740] disabled:opacity-50"
            >
              <FolderPlus className="w-4 h-4" aria-hidden="true" />
              {seedingCategories
                ? 'جاري إضافة التصنيفات...'
                : 'إضافة التصنيفات الافتراضية (مسابقات التوظيف، مسابقات الترقية...)'}
            </button>
            <Link to="/admin/categories" className="underline font-bold text-[#123B5D]">
              إدارة التصنيفات
            </Link>
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="bg-red-50 border border-red-200 text-[#D21034] rounded-lg p-3.5 text-sm">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prod-title" className="block text-xs font-bold text-slate-700 mb-1">
              عنوان المنتج
            </label>
            <input
              id="prod-title"
              type="text"
              required
              minLength={2}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="prod-slug" className="block text-xs font-bold text-slate-700 mb-1">
              الرابط (Slug إنجليزي)
            </label>
            <input
              id="prod-slug"
              type="text"
              dir="ltr"
              required
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="teachers-guide-2026"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-left font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="prod-cat" className="block text-xs font-bold text-slate-700">
                التصنيف
              </label>
              <button
                type="button"
                onClick={() => setShowQuickCat((prev) => !prev)}
                className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#2D8FCB] hover:underline"
              >
                <Plus className="w-3 h-3" aria-hidden="true" />
                {showQuickCat ? 'إخفاء' : 'تصنيف جديد'}
              </button>
            </div>
            <select
              id="prod-cat"
              value={categoryId}
              disabled={categoriesLoading}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white disabled:bg-slate-100"
            >
              {categoriesLoading ? (
                <option value="">جاري تجهيز التصنيفات...</option>
              ) : categories.length === 0 ? (
                <option value="">لا توجد تصنيفات</option>
              ) : (
                categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label htmlFor="prod-role" className="block text-xs font-bold text-slate-700 mb-1">
              الرتبة المستهدفة
            </label>
            <select
              id="prod-role"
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
            <label htmlFor="prod-exam" className="block text-xs font-bold text-slate-700 mb-1">
              نوع المسابقة
            </label>
            <select
              id="prod-exam"
              value={examType}
              onChange={(e) => setExamType(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              {EXAM_TYPES.map((ex) => (
                <option key={ex} value={ex}>
                  {ex}
                </option>
              ))}
            </select>
          </div>
        </div>

        {showQuickCat && (
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2.5">
            <p className="text-xs font-bold text-[#123B5D]">إضافة تصنيف جديد مباشرة</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                placeholder="اسم التصنيف (مثال: مسابقات الترقية)"
                value={quickCatName}
                onChange={(e) => setQuickCatName(e.target.value)}
                className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs bg-white"
              />
              <input
                type="text"
                dir="ltr"
                placeholder="slug (e.g. promotion-exams)"
                value={quickCatSlug}
                onChange={(e) => setQuickCatSlug(e.target.value)}
                className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-mono text-left bg-white"
              />
              <button
                type="button"
                disabled={quickCatBusy}
                onClick={() => void handleQuickAddCategory()}
                className="px-3 py-1.5 bg-[#006233] text-white text-xs font-bold rounded-lg hover:bg-[#004d28] disabled:opacity-50"
              >
                {quickCatBusy ? 'جاري الحفظ...' : 'حفظ وتحديد التصنيف'}
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="prod-format" className="block text-xs font-bold text-slate-700 mb-1">
              الصيغة
            </label>
            <select
              id="prod-format"
              value={format}
              onChange={(e) => setFormat(e.target.value as ProductFormat)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              <option value="physical">كتاب ورقي</option>
              <option value="digital">نسخة رقمية</option>
              <option value="bundle">حزمة (ورقي + رقمي)</option>
            </select>
          </div>

          <div>
            <label htmlFor="prod-price" className="block text-xs font-bold text-slate-700 mb-1">
              السعر (دج)
            </label>
            <input
              id="prod-price"
              type="number"
              min={0}
              required
              value={price}
              onChange={(e) => setPrice(Number(e.target.value))}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="prod-stock" className="block text-xs font-bold text-slate-700 mb-1">
              الكمية في المخزون
            </label>
            <input
              id="prod-stock"
              type="number"
              min={0}
              disabled={format === 'digital'}
              value={stockQuantity}
              onChange={(e) => setStockQuantity(Number(e.target.value))}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm tabular-nums disabled:bg-slate-100"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="prod-edition" className="block text-xs font-bold text-slate-700 mb-1">
              الطبعة
            </label>
            <input
              id="prod-edition"
              type="text"
              value={edition}
              onChange={(e) => setEdition(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="prod-pages" className="block text-xs font-bold text-slate-700 mb-1">
              عدد الصفحات
            </label>
            <input
              id="prod-pages"
              type="number"
              min={0}
              value={pageCount}
              onChange={(e) => setPageCount(Number(e.target.value))}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="prod-asset" className="block text-xs font-bold text-slate-700 mb-1">
              معرف الأصل الرقمي (اختياري)
            </label>
            <input
              id="prod-asset"
              type="text"
              dir="ltr"
              value={digitalAssetId}
              onChange={(e) => setDigitalAssetId(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-left font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
          <div className="sm:col-span-5">
            <label htmlFor="prod-cover-preset" className="block text-xs font-bold text-slate-700 mb-1">
              اختيار غلاف جاهز (الأغلفة المعتمدة)
            </label>
            <select
              id="prod-cover-preset"
              value={PRODUCT_COVER_PRESETS.some((p) => p.url === coverImage) ? coverImage : ''}
              onChange={(e) => {
                if (e.target.value) setCoverImage(e.target.value);
              }}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              <option value="">رابط مخصص...</option>
              {PRODUCT_COVER_PRESETS.map((preset) => (
                <option key={preset.url} value={preset.url}>
                  {preset.label}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-5">
            <label htmlFor="prod-cover" className="block text-xs font-bold text-slate-700 mb-1">
              رابط صورة الغلاف
            </label>
            <input
              id="prod-cover"
              type="text"
              dir="ltr"
              value={coverImage}
              onChange={(e) => setCoverImage(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-left"
            />
          </div>
          <div className="sm:col-span-2 flex flex-col items-center">
            <span className="block text-[11px] font-bold text-slate-500 mb-1">معاينة</span>
            <div className="w-16 h-20 rounded-lg border border-slate-200 bg-white p-1 overflow-hidden">
              <SafeImage
                src={coverImage}
                alt="معاينة غلاف الكتاب"
                className="w-full h-full object-contain"
              />
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="prod-gallery" className="block text-xs font-bold text-slate-700 mb-1">
            صور إضافية للمعرض (اختياري، رابط في كل سطر)
          </label>
          <textarea
            id="prod-gallery"
            rows={2}
            dir="ltr"
            value={extraGalleryText}
            onChange={(e) => setExtraGalleryText(e.target.value)}
            placeholder="/src/assets/images/sample-page-1.jpg"
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs text-left font-mono"
          />
        </div>

        <div>
          <label htmlFor="prod-short" className="block text-xs font-bold text-slate-700 mb-1">
            وصف مختصر
          </label>
          <input
            id="prod-short"
            type="text"
            required
            value={shortDescription}
            onChange={(e) => setShortDescription(e.target.value)}
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label htmlFor="prod-desc" className="block text-xs font-bold text-slate-700 mb-1">
            الوصف الكامل
          </label>
          <textarea
            id="prod-desc"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
          />
        </div>

        <div className="flex flex-wrap gap-6 pt-2">
          <label className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
            />
            <span>منشور في المتجر</span>
          </label>
          <label className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={isFeatured}
              onChange={(e) => setIsFeatured(e.target.checked)}
            />
            <span>عرض ضمن الكتب المميزة</span>
          </label>
        </div>

        <div className="pt-4">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 bg-[#123B5D] text-white text-sm font-bold rounded-lg hover:bg-[#0B2740] disabled:bg-slate-300"
          >
            {saving ? 'جاري الحفظ...' : 'حفظ المنتج'}
          </button>
        </div>
      </form>
    </div>
  );
}
