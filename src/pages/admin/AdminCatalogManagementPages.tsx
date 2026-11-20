import { useCallback, useEffect, useState } from 'react';
import { Download, Edit3, FolderPlus, Pencil, Power, Trash2, Upload } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCatalog } from '../../context/CatalogContext';
import { isValidSlug } from '../../lib/validation';
import {
  deleteAdminDigitalAsset,
  downloadDigitalAssetBlob,
  fetchAdminDigitalAssets,
  registerAdminDigitalAsset,
  uploadAdminDigitalAssetFile,
} from '../../services/api.service';
import {
  adminDeleteDoc,
  adminEnsureDefaultCategories,
  adminFetchCollection,
  adminSaveDigitalAsset,
  adminSavePromotion,
  adminUpsertCategory,
} from '../../services/firestore-admin.service';
import {
  TARGET_ROLES,
  type Category,
  type DigitalAsset,
  type Product,
  type Promotion,
} from '../../types/domain';

export function AdminCategoriesPage() {
  const { refreshCatalog } = useCatalog();
  const [categories, setCategories] = useState<Category[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [displayOrder, setDisplayOrder] = useState(1);
  const [isActive, setIsActive] = useState(true);
  const [seedingDefaults, setSeedingDefaults] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    const list = await adminFetchCollection<Category>('categories').catch(() => []);
    setCategories(list.sort((a, b) => a.displayOrder - b.displayOrder));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setSlug('');
    setDescription('');
    setDisplayOrder(categories.length + 1);
    setIsActive(true);
  };

  const handleSeedDefaults = async () => {
    setError(null);
    setSuccess(null);
    setSeedingDefaults(true);
    try {
      const updated = await adminEnsureDefaultCategories(categories.map((c) => c.id));
      setCategories(updated.sort((a, b) => a.displayOrder - b.displayOrder));
      await refreshCatalog();
      setSuccess('تمت إضافة التصنيفات الافتراضية المفقودة (بما فيها مسابقات التوظيف ومسابقات الترقية).');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إضافة التصنيفات الافتراضية.');
    } finally {
      setSeedingDefaults(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const cleanSlug = slug.trim().toLowerCase();
    if (name.trim().length < 2 || !isValidSlug(cleanSlug)) {
      setError('يجب إدخال اسم تصنيف صالح وSlug بأحرف إنجليزية صغيرة وشرطات.');
      return;
    }
    try {
      await adminUpsertCategory({
        id: editingId ?? `cat-${cleanSlug}`,
        name: name.trim(),
        slug: cleanSlug,
        description: description.trim(),
        displayOrder: Number(displayOrder),
        isActive,
      });
      setSuccess(editingId ? 'تم تحديث التصنيف بنجاح.' : 'تمت إضافة التصنيف بنجاح.');
      resetForm();
      await load();
      await refreshCatalog();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ التصنيف.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-[#123B5D]">إدارة التصنيفات</h1>
        <button
          type="button"
          disabled={seedingDefaults}
          onClick={() => void handleSeedDefaults()}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#006233] text-white text-xs font-bold rounded-lg hover:bg-[#004d28] disabled:opacity-50"
        >
          <FolderPlus className="w-4 h-4" aria-hidden="true" />
          {seedingDefaults
            ? 'جاري التهيئة...'
            : 'إضافة التصنيفات الافتراضية (مسابقات التوظيف، مسابقات الترقية...)'}
        </button>
      </div>

      {error && <div role="alert" className="bg-red-50 text-[#D21034] p-3 rounded-lg text-sm">{error}</div>}
      {success && <div className="bg-emerald-50 text-[#006233] p-3 rounded-lg text-sm font-medium">{success}</div>}

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-[#123B5D]">
            {editingId ? `تعديل التصنيف (${editingId})` : 'إضافة تصنيف جديد'}
          </h2>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-xs font-bold text-slate-600 hover:underline">
              إلغاء التعديل
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-xs font-bold mb-1">اسم التصنيف</label>
            <input required minLength={2} value={name} onChange={(e) => setName(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Slug</label>
            <input required dir="ltr" value={slug} onChange={(e) => setSlug(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono text-left" />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">الترتيب</label>
            <input type="number" min={0} max={10000} value={displayOrder} onChange={(e) => setDisplayOrder(Number(e.target.value))} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          </div>
          <button type="submit" className="px-4 py-2.5 bg-[#123B5D] text-white text-xs font-bold rounded-lg hover:bg-[#0B2740]">
            {editingId ? 'حفظ التعديل' : 'إضافة تصنيف'}
          </button>
        </div>

        <div>
          <label className="block text-xs font-bold mb-1">الوصف</label>
          <input value={description} onChange={(e) => setDescription(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
          <span>تصنيف نشط ومرئي في المتجر</span>
        </label>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {categories.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-500">
            لا توجد تصنيفات مسجلة بعد. اضغط على زر &quot;إضافة التصنيفات الافتراضية&quot; بالأعلى.
          </p>
        ) : (
          categories.map((c) => (
            <div key={c.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-bold text-[#123B5D] text-sm">{c.name}</p>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                      c.isActive ? 'bg-emerald-50 text-[#006233]' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {c.isActive ? 'نشط' : 'مخفي'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {c.slug} · الترتيب: {c.displayOrder} {c.description ? `· ${c.description}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(c.id);
                    setName(c.name);
                    setSlug(c.slug);
                    setDescription(c.description ?? '');
                    setDisplayOrder(c.displayOrder);
                    setIsActive(Boolean(c.isActive));
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-[#123B5D] border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  تعديل
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await adminUpsertCategory({ ...c, isActive: !c.isActive });
                    await load();
                    await refreshCatalog();
                  }}
                  className="px-2.5 py-1.5 text-xs font-bold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  {c.isActive ? 'إخفاء' : 'تفعيل'}
                </button>
                <button
                  type="button"
                  aria-label={`حذف ${c.name}`}
                  onClick={async () => {
                    await adminDeleteDoc('categories', c.id);
                    if (editingId === c.id) resetForm();
                    await load();
                    await refreshCatalog();
                  }}
                  className="p-1.5 text-[#D21034] hover:bg-red-50 rounded"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

type AdminDigitalAssetItem = DigitalAsset & { fileExists?: boolean };

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      const base64 = result.includes(',') ? result.split(',').pop() || '' : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('تعذر قراءة الملف المختار.'));
    reader.readAsDataURL(file);
  });
}

export function AdminDigitalAssetsPage() {
  const { getIdToken } = useAuth();
  const { products: catalogProducts, refreshCatalog } = useCatalog();
  const [assets, setAssets] = useState<AdminDigitalAssetItem[]>([]);
  const [fsCreatedAtById, setFsCreatedAtById] = useState<Record<string, unknown>>({});
  const [products, setProducts] = useState<Product[]>([]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [targetRole, setTargetRole] = useState<string>(TARGET_ROLES[0]);
  const [subject, setSubject] = useState('التشريع المدرسي');
  const [fileType, setFileType] = useState('PDF');
  const [accessPolicy, setAccessPolicy] = useState<'free' | 'paid_verified'>('free');
  const [active, setActive] = useState(true);
  const [productId, setProductId] = useState('');
  const [fileName, setFileName] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [textContent, setTextContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const load = useCallback(async () => {
    const token = await getIdToken();
    const [fsList, fsProds, serverAssets] = await Promise.all([
      adminFetchCollection<DigitalAsset>('digitalAssets').catch(() => []),
      adminFetchCollection<Product>('products').catch(() => []),
      token ? fetchAdminDigitalAssets(token).catch(() => []) : Promise.resolve([]),
    ]);

    const createdAtMap: Record<string, unknown> = {};
    for (const d of fsList) {
      createdAtMap[d.id] = d.createdAt;
    }
    setFsCreatedAtById(createdAtMap);

    setProducts(fsProds.length > 0 ? fsProds : catalogProducts);

    if (serverAssets.length > 0) {
      setAssets(serverAssets);
    } else {
      setAssets(fsList);
    }
  }, [getIdToken, catalogProducts]);

  useEffect(() => {
    void load();
  }, [load]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setTargetRole(TARGET_ROLES[0]);
    setSubject('التشريع المدرسي');
    setFileType('PDF');
    setAccessPolicy('free');
    setActive(true);
    setProductId('');
    setFileName('');
    setSelectedFile(null);
    setTextContent('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    setSaving(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('يرجى تسجيل الدخول بحساب المسؤول.');

      let storagePath = fileName.trim();

      if (selectedFile) {
        const contentBase64 = await fileToBase64(selectedFile);
        const uploadData = await uploadAdminDigitalAssetFile(token, {
          fileName: storagePath || selectedFile.name,
          contentBase64,
        });
        storagePath = uploadData.storagePath;
      } else if (textContent.trim()) {
        const targetTxtName = storagePath || `asset-${Date.now()}.txt`;
        const uploadData = await uploadAdminDigitalAssetFile(token, {
          fileName: targetTxtName,
          textContent,
        });
        storagePath = uploadData.storagePath;
      } else if (!editingId && !storagePath) {
        throw new Error('يرجى رفع ملف رقمي أو كتابة محتوى نصي أو تحديد اسم ملف مخزن.');
      }

      const id = editingId || `asset-${Date.now().toString(36)}`;
      const existingAsset = editingId ? assets.find((a) => a.id === editingId) : undefined;
      const existingCreatedAt = fsCreatedAtById[id];
      const isNewInFirestore = !existingCreatedAt;

      const assetRecord: DigitalAsset = {
        id,
        title: title.trim(),
        description: description.trim(),
        targetRole,
        subject: subject.trim(),
        fileType: fileType.trim() || 'وثيقة رقمية',
        storagePath: storagePath || existingAsset?.storagePath || `${id}.txt`,
        accessPolicy,
        productId: productId.trim() || undefined,
        active,
        downloadCount: existingAsset?.downloadCount ?? 0,
        createdAt:
          typeof existingAsset?.createdAt === 'string'
            ? existingAsset.createdAt
            : new Date().toISOString(),
      };

      await adminSaveDigitalAsset(assetRecord, isNewInFirestore, existingCreatedAt);
      await registerAdminDigitalAsset(token, assetRecord);

      resetForm();
      await load();
      await refreshCatalog();
      setStatus({
        type: 'ok',
        text: editingId
          ? 'تم تحديث بيانات الأصل الرقمي والملف المحمي بنجاح.'
          : 'تم حفظ الأصل الرقمي وتخزين الملف بأمان خارج المسار العام.',
      });
    } catch (err) {
      setStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر حفظ الأصل الرقمي.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (asset: AdminDigitalAssetItem) => {
    setStatus(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      const updated: DigitalAsset = { ...asset, active: !asset.active };
      const existingCreatedAt = fsCreatedAtById[asset.id];
      await adminSaveDigitalAsset(updated, !existingCreatedAt, existingCreatedAt);
      await registerAdminDigitalAsset(token, updated);
      await load();
      await refreshCatalog();
    } catch (err) {
      setStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر تغيير حالة التفعيل.',
      });
    }
  };

  const handleAdminDownload = async (asset: AdminDigitalAssetItem) => {
    setStatus(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      await downloadDigitalAssetBlob(
        `/api/digital-assets/${encodeURIComponent(asset.id)}/download`,
        {
          bearerToken: token,
          fallbackFileName: asset.storagePath || `${asset.id}.txt`,
        },
      );
    } catch (err) {
      setStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر تحميل الملف.',
      });
    }
  };

  const handleDelete = async (asset: AdminDigitalAssetItem) => {
    setStatus(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      await adminDeleteDoc('digitalAssets', asset.id).catch(() => undefined);
      await deleteAdminDigitalAsset(token, asset.id);
      if (editingId === asset.id) resetForm();
      await load();
      await refreshCatalog();
      setStatus({ type: 'ok', text: `تم حذف الأصل الرقمي "${asset.title}".` });
    } catch (err) {
      setStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر حذف الأصل الرقمي.',
      });
    }
  };

  const digitalProducts = products.filter((p) => p.format === 'digital' || p.format === 'bundle');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#123B5D]">إدارة الأصول والملفات الرقمية</h1>
          <p className="text-xs text-slate-500 mt-1">
            تُخزن الملفات في مجلد خاص على الخادم محظور الوصول إليه مباشرة، وتُسلّم حصراً بعد التحقق من الاستحقاق.
          </p>
        </div>
        {editingId && (
          <button
            type="button"
            onClick={resetForm}
            className="px-3.5 py-2 border border-slate-300 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            إلغاء التعديل وإضافة جديد
          </button>
        )}
      </div>

      {status && (
        <div
          className={`border p-3.5 rounded-lg text-sm font-medium ${
            status.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-[#006233]'
              : 'bg-red-50 border-red-200 text-[#D21034]'
          }`}
        >
          {status.text}
        </div>
      )}

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-base font-extrabold text-[#123B5D]">
            {editingId ? `تعديل الأصل الرقمي (${editingId})` : 'إضافة أصل رقمي جديد'}
          </h2>
          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="rounded border-slate-300"
            />
            مفعل في المكتبة والتحميل
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label htmlFor="asset-title" className="block text-xs font-bold mb-1">
              عنوان الملف
            </label>
            <input
              id="asset-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="asset-policy" className="block text-xs font-bold mb-1">
              سياسة الوصول
            </label>
            <select
              id="asset-policy"
              value={accessPolicy}
              onChange={(e) => setAccessPolicy(e.target.value as 'free' | 'paid_verified')}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              <option value="free">مجاني مفتوح</option>
              <option value="paid_verified">مدفوع (يتطلب تحقق الطلب وتأكيد الدفع)</option>
            </select>
          </div>
          <div>
            <label htmlFor="asset-role" className="block text-xs font-bold mb-1">
              الرتبة المستهدفة
            </label>
            <select
              id="asset-role"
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
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label htmlFor="asset-subject" className="block text-xs font-bold mb-1">
              المادة / المحور
            </label>
            <input
              id="asset-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="asset-filetype" className="block text-xs font-bold mb-1">
              نوع الصيغة الظاهر
            </label>
            <select
              id="asset-filetype"
              value={fileType}
              onChange={(e) => setFileType(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              <option value="PDF">PDF</option>
              <option value="DOCX">DOCX</option>
              <option value="ZIP">حزمة ملفات (ZIP)</option>
              <option value="EPUB">EPUB</option>
              <option value="TXT">نصي (TXT)</option>
              <option value="وثيقة رقمية">وثيقة رقمية</option>
            </select>
          </div>
          <div>
            <label htmlFor="asset-product" className="block text-xs font-bold mb-1">
              المنتج المرتبط (للملفات المدفوعة)
            </label>
            <select
              id="asset-product"
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              <option value="">بدون ربط بمنتج</option>
              {digitalProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} ({p.id})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label htmlFor="asset-file-upload" className="block text-xs font-bold mb-1">
              رفع ملف حقيقي إلى التخزين المحمي (PDF, DOCX, ZIP, EPUB, TXT — حد 15MB)
            </label>
            <label className="flex items-center justify-between gap-2 border border-dashed border-slate-300 rounded-lg px-3 py-2 text-xs bg-slate-50 cursor-pointer hover:border-[#123B5D]">
              <span className="inline-flex items-center gap-2 text-slate-700 truncate">
                <Upload className="w-4 h-4 text-[#123B5D] shrink-0" />
                {selectedFile
                  ? `${selectedFile.name} (${Math.max(1, Math.round(selectedFile.size / 1024))} KB)`
                  : 'اختر ملفاً لرفعه إلى مجلد التخزين المحمي...'}
              </span>
              <input
                id="asset-file-upload"
                type="file"
                accept=".pdf,.txt,.md,.doc,.docx,.epub,.zip,.csv"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  setSelectedFile(file);
                  if (file) {
                    setFileName(file.name);
                    const ext = file.name.split('.').pop()?.toUpperCase();
                    if (ext) setFileType(ext);
                  }
                }}
                className="sr-only"
              />
            </label>
          </div>
          <div>
            <label htmlFor="asset-filename" className="block text-xs font-bold mb-1">
              اسم الملف المحفوظ على الخادم
            </label>
            <input
              id="asset-filename"
              dir="ltr"
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              placeholder="guide-2026.pdf"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-left font-mono"
            />
          </div>
        </div>

        <div>
          <label htmlFor="asset-desc" className="block text-xs font-bold mb-1">
            وصف مختصر
          </label>
          <input
            id="asset-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label htmlFor="asset-text-content" className="block text-xs font-bold mb-1">
            أو كتابة محتوى نصي مباشر (يُنشئ ملف TXT/MD على الخادم إذا لم يُرفع ملف)
          </label>
          <textarea
            id="asset-text-content"
            rows={3}
            value={textContent}
            onChange={(e) => setTextContent(e.target.value)}
            placeholder="محتوى الملخص أو الدليل الرقمي..."
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 bg-[#123B5D] text-white text-xs font-bold rounded-lg hover:bg-[#0B2740] disabled:opacity-60"
        >
          {saving ? 'جاري الرفع والحفظ...' : editingId ? 'حفظ التعديلات' : 'حفظ الأصل الرقمي'}
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {assets.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-500">لا توجد أصول رقمية مسجلة حالياً.</p>
        ) : (
          assets.map((a) => {
            const linkedProd = a.productId ? products.find((p) => p.id === a.productId) : undefined;
            return (
              <div key={a.id} className="p-4 flex flex-wrap items-center justify-between gap-4 text-sm">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-bold text-[#123B5D]">{a.title}</p>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                        a.accessPolicy === 'free'
                          ? 'bg-emerald-50 text-[#006233]'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {a.accessPolicy === 'free' ? 'مجاني' : 'مدفوع ومؤمن'}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                        a.active ? 'bg-slate-100 text-slate-700' : 'bg-red-50 text-[#D21034]'
                      }`}
                    >
                      {a.active ? 'مفعل' : 'معطل'}
                    </span>
                    {typeof a.fileExists === 'boolean' && (
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                          a.fileExists
                            ? 'bg-sky-50 text-[#123B5D]'
                            : 'bg-red-50 text-[#D21034]'
                        }`}
                      >
                        {a.fileExists ? 'الملف جاهز على الخادم' : 'ملف التخزين غير مرفوع'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 font-mono" dir="ltr">
                    {a.id} · {a.fileType} · {a.storagePath || '—'} · التنزيلات: {a.downloadCount ?? 0}
                  </p>
                  {linkedProd && (
                    <p className="text-xs text-[#2D8FCB]">
                      مرتبط بالمنتج: {linkedProd.title} ({linkedProd.id})
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleAdminDownload(a)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-bold text-[#123B5D] hover:bg-slate-50"
                    aria-label={`تحميل تجريبي لـ ${a.title}`}
                  >
                    <Download className="w-3.5 h-3.5" />
                    اختبار التحميل
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(a.id);
                      setTitle(a.title);
                      setDescription(a.description ?? '');
                      setTargetRole(a.targetRole || TARGET_ROLES[0]);
                      setSubject(a.subject ?? '');
                      setFileType(a.fileType || 'PDF');
                      setAccessPolicy(a.accessPolicy);
                      setActive(a.active);
                      setProductId(a.productId ?? '');
                      setFileName(a.storagePath ?? '');
                      setSelectedFile(null);
                      setTextContent('');
                    }}
                    className="p-1.5 text-slate-600 hover:bg-slate-100 rounded"
                    aria-label={`تعديل ${a.title}`}
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleActive(a)}
                    className="p-1.5 text-amber-700 hover:bg-amber-50 rounded"
                    aria-label={a.active ? `تعطيل ${a.title}` : `تفعيل ${a.title}`}
                  >
                    <Power className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(a)}
                    className="p-1.5 text-[#D21034] hover:bg-red-50 rounded"
                    aria-label={`حذف ${a.title}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export function AdminPromotionsPage() {
  const { refreshCatalog } = useCatalog();
  const [promos, setPromos] = useState<Promotion[]>([]);
  const [title, setTitle] = useState('');
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed_dzd'>('percentage');
  const [discountValue, setDiscountValue] = useState(10);
  const [productIdsText, setProductIdsText] = useState('');

  const load = useCallback(async () => {
    const list = await adminFetchCollection<Promotion>('promotions').catch(() => []);
    setPromos(list);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const productIds = productIdsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    await adminSavePromotion({
      id: `promo-${Date.now().toString(36)}`,
      title,
      discountType,
      discountValue: Number(discountValue),
      productIds,
      active: true,
    });
    setTitle('');
    setProductIdsText('');
    await load();
    await refreshCatalog();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-[#123B5D]">إدارة العروض والتخفيضات</h1>

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
        <div>
          <label className="block text-xs font-bold mb-1">عنوان العرض</label>
          <input required value={title} onChange={(e) => setTitle(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">النوع</label>
          <select value={discountType} onChange={(e) => setDiscountType(e.target.value as 'percentage' | 'fixed_dzd')} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white">
            <option value="percentage">نسبة مئوية (%)</option>
            <option value="fixed_dzd">مبلغ ثابت (دج)</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">القيمة</label>
          <input type="number" min={1} value={discountValue} onChange={(e) => setDiscountValue(Number(e.target.value))} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm tabular-nums" />
        </div>
        <button type="submit" className="px-4 py-2.5 bg-[#123B5D] text-white text-xs font-bold rounded-lg">إضافة عرض</button>
        <div className="md:col-span-4">
          <label className="block text-xs font-bold mb-1">معرفات المنتجات المشمولة (اتركه فارغاً لتطبيق العرض على الكل)</label>
          <input dir="ltr" value={productIdsText} onChange={(e) => setProductIdsText(e.target.value)} placeholder="prod-teachers-guide-2026" className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono text-left" />
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {promos.map((pr) => (
          <div key={pr.id} className="p-4 flex items-center justify-between text-sm">
            <div>
              <p className="font-bold text-[#123B5D]">{pr.title}</p>
              <p className="text-xs text-slate-500">
                {pr.discountType === 'percentage' ? `${pr.discountValue}%` : `${pr.discountValue} دج`} ·{' '}
                {pr.active ? 'نشط' : 'متوقف'}
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await adminDeleteDoc('promotions', pr.id);
                await load();
                await refreshCatalog();
              }}
              className="p-1.5 text-[#D21034] hover:bg-red-50 rounded"
              aria-label={`حذف ${pr.title}`}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
