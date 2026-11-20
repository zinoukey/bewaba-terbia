import { useEffect, useState } from 'react';
import { useCatalog } from '../../context/CatalogContext';
import { adminSaveSiteSettings } from '../../services/firestore-admin.service';
import type { SiteSettings, WilayaDeliveryRule } from '../../types/domain';

export function AdminSettingsPage() {
  const { siteSettings, refreshCatalog } = useCatalog();
  const [form, setForm] = useState<SiteSettings>(siteSettings);
  const [wilayaSearch, setWilayaSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setForm(siteSettings);
  }, [siteSettings]);

  const updateWilaya = (code: string, patch: Partial<WilayaDeliveryRule>) => {
    setForm((prev) => ({
      ...prev,
      deliveryConfig: {
        ...prev.deliveryConfig,
        wilayas: prev.deliveryConfig.wilayas.map((w) =>
          w.code === code ? { ...w, ...patch } : w,
        ),
      },
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await adminSaveSiteSettings(form);
      await refreshCatalog();
      setMessage('تم حفظ إعدادات المنصة وجدول التوصيل للولايات الـ 58 في Firestore بنجاح.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'تعذر حفظ الإعدادات.');
    } finally {
      setSaving(false);
    }
  };

  const visibleWilayas = form.deliveryConfig.wilayas.filter((w) =>
    `${w.code} ${w.nameAr} ${w.nameFr}`.toLowerCase().includes(wilayaSearch.trim().toLowerCase()),
  );

  return (
    <form onSubmit={handleSave} className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-extrabold text-[#123B5D]">إعدادات المنصة والتوصيل</h1>
        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 bg-[#123B5D] text-white text-sm font-bold rounded-lg hover:bg-[#0B2740] disabled:opacity-50"
        >
          {saving ? 'جاري الحفظ...' : 'حفظ جميع الإعدادات'}
        </button>
      </div>

      {message && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-medium text-[#123B5D]">
          {message}
        </div>
      )}

      {/* Brand & Contact */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="text-base font-extrabold text-[#123B5D]">بيانات المنصة والتواصل</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">اسم المنصة (عربي)</label>
            <input
              type="text"
              value={form.brandNameAr}
              onChange={(e) => setForm({ ...form, brandNameAr: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">البريد الإلكتروني</label>
            <input
              type="email"
              dir="ltr"
              value={form.contactEmail}
              onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-left"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">الهاتف</label>
            <input
              type="text"
              dir="ltr"
              value={form.contactPhone}
              onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-left"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">العنوان</label>
            <input
              type="text"
              value={form.contactAddress}
              onChange={(e) => setForm({ ...form, contactAddress: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>
        </div>
      </section>

      {/* Delivery Configuration */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-base font-extrabold text-[#123B5D]">
            إعدادات التوصيل وأسعار الولايات (58 ولاية)
          </h2>
          <label className="inline-flex items-center gap-2 text-sm font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={form.deliveryConfig.enabled}
              onChange={(e) =>
                setForm({
                  ...form,
                  deliveryConfig: { ...form.deliveryConfig, enabled: e.target.checked },
                })
              }
            />
            <span>تفعيل التوصيل الفيزيائي</span>
          </label>
        </div>

        {!form.deliveryConfig.enabled && (
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              رسالة التوقف المؤقت للعملاء
            </label>
            <input
              type="text"
              value={form.deliveryConfig.temporaryPauseMessage}
              onChange={(e) =>
                setForm({
                  ...form,
                  deliveryConfig: {
                    ...form.deliveryConfig,
                    temporaryPauseMessage: e.target.value,
                  },
                })
              }
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>
        )}

        <div>
          <input
            type="search"
            value={wilayaSearch}
            onChange={(e) => setWilayaSearch(e.target.value)}
            placeholder="تصفية الولايات بالاسم أو الرقم..."
            className="w-full max-w-sm border border-slate-300 rounded-lg px-3 py-2 text-sm"
          />
        </div>

        <div className="overflow-x-auto max-h-[460px] border border-slate-200 rounded-lg">
          <table className="w-full text-xs text-right">
            <thead className="bg-slate-50 border-b border-slate-200 sticky top-0">
              <tr>
                <th className="py-2.5 px-3 font-bold">الولاية</th>
                <th className="py-2.5 px-3 font-bold">توصيل للمنزل (دج)</th>
                <th className="py-2.5 px-3 font-bold">استلام من المكتب (دج)</th>
                <th className="py-2.5 px-3 font-bold">المدة التقديرية</th>
                <th className="py-2.5 px-3 font-bold">متاح</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleWilayas.map((w) => (
                <tr key={w.code}>
                  <td className="py-2 px-3 font-bold">
                    <span className="font-mono text-slate-500">{w.code}</span> - {w.nameAr}
                  </td>
                  <td className="py-2 px-3">
                    <input
                      type="number"
                      min={0}
                      value={w.homeDeliveryFee}
                      onChange={(e) =>
                        updateWilaya(w.code, { homeDeliveryFee: Number(e.target.value) })
                      }
                      className="w-24 border border-slate-300 rounded px-2 py-1 tabular-nums"
                    />
                  </td>
                  <td className="py-2 px-3">
                    <input
                      type="number"
                      min={0}
                      value={w.stopDeskFee}
                      onChange={(e) =>
                        updateWilaya(w.code, { stopDeskFee: Number(e.target.value) })
                      }
                      className="w-24 border border-slate-300 rounded px-2 py-1 tabular-nums"
                    />
                  </td>
                  <td className="py-2 px-3">
                    <input
                      type="text"
                      value={w.estimatedDaysText}
                      onChange={(e) => updateWilaya(w.code, { estimatedDaysText: e.target.value })}
                      className="w-36 border border-slate-300 rounded px-2 py-1"
                    />
                  </td>
                  <td className="py-2 px-3">
                    <input
                      type="checkbox"
                      aria-label={`تفعيل التوصيل لولاية ${w.nameAr}`}
                      checked={w.isAvailable}
                      onChange={(e) => updateWilaya(w.code, { isAvailable: e.target.checked })}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Legal Pages */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="text-base font-extrabold text-[#123B5D]">النصوص التعريفية والقانونية</h2>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">عن المنصة</label>
          <textarea
            rows={3}
            value={form.legalPages.aboutContent}
            onChange={(e) =>
              setForm({
                ...form,
                legalPages: { ...form.legalPages, aboutContent: e.target.value },
              })
            }
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">سياسة الخصوصية</label>
          <textarea
            rows={3}
            value={form.legalPages.privacyContent}
            onChange={(e) =>
              setForm({
                ...form,
                legalPages: { ...form.legalPages, privacyContent: e.target.value },
              })
            }
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">الشروط والأحكام</label>
          <textarea
            rows={3}
            value={form.legalPages.termsContent}
            onChange={(e) =>
              setForm({
                ...form,
                legalPages: { ...form.legalPages, termsContent: e.target.value },
              })
            }
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
          />
        </div>
      </section>
    </form>
  );
}
