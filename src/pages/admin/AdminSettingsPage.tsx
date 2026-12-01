import { useEffect, useState } from 'react';
import { useCatalog } from '../../context/CatalogContext';
import { normalizeAdSenseConfig, validateAdSenseConfig } from '../../lib/adsense';
import { adminSaveSiteSettings } from '../../services/firestore-admin.service';
import type {
  AdSenseConfig,
  AdSenseFormat,
  SiteSettings,
  WilayaDeliveryRule,
} from '../../types/domain';

export function AdminSettingsPage() {
  const { siteSettings, refreshCatalog } = useCatalog();
  const [form, setForm] = useState<SiteSettings>(() => ({
    ...siteSettings,
    adsenseConfig: normalizeAdSenseConfig(siteSettings.adsenseConfig),
  }));
  const [wilayaSearch, setWilayaSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setForm({
      ...siteSettings,
      adsenseConfig: normalizeAdSenseConfig(siteSettings.adsenseConfig),
    });
  }, [siteSettings]);

  const adsense = normalizeAdSenseConfig(form.adsenseConfig);

  const updateAdSense = (patch: Partial<AdSenseConfig>) => {
    setForm((prev) => ({
      ...prev,
      adsenseConfig: {
        ...normalizeAdSenseConfig(prev.adsenseConfig),
        ...patch,
      },
    }));
  };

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
    setMessage(null);
    setErrorMsg(null);

    const adCheck = validateAdSenseConfig(adsense);
    if (adCheck.valid === false) {
      setErrorMsg(adCheck.error);
      return;
    }

    setSaving(true);
    try {
      await adminSaveSiteSettings({
        ...form,
        adsenseConfig: adCheck.normalized,
      });
      await refreshCatalog();
      setMessage('تم حفظ إعدادات المنصة وإعلانات Google AdSense وجدول التوصيل في Firestore بنجاح.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر حفظ الإعدادات.');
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
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-sm font-medium text-[#006233]">
          {message}
        </div>
      )}
      {errorMsg && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm font-medium text-[#991B1B]">
          {errorMsg}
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

      {/* Google AdSense Configuration */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-extrabold text-[#123B5D]">
              إعلانات Google AdSense (أسفل الصفحة والجانب)
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              يتم حقن شيفرة Google AdSense تلقائياً في صفحات التصفح والمحتوى وتُخفى تلقائياً في صفحات الدفع والسلة.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-sm font-bold cursor-pointer text-[#123B5D]">
            <input
              type="checkbox"
              checked={adsense.enabled}
              onChange={(e) => updateAdSense({ enabled: e.target.checked })}
            />
            <span>تفعيل إعلانات AdSense</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <div>
            <label htmlFor="adsense-client-id" className="block text-xs font-bold text-slate-700 mb-1">
              معرف الناشر (Publisher / Client ID)
            </label>
            <input
              id="adsense-client-id"
              type="text"
              dir="ltr"
              placeholder="ca-pub-1234567890123456"
              value={adsense.clientId}
              onChange={(e) => updateAdSense({ clientId: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-left font-mono"
            />
          </div>
          <div className="pb-2">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={adsense.testMode}
                onChange={(e) => updateAdSense({ testMode: e.target.checked })}
              />
              <span>وضع المعاينة والاختبار (يعرض إطار معاينة المواضع الإعلانية قبل موافقة AdSense)</span>
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Bottom Ad Card */}
          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#123B5D]">إعلان أسفل الصفحة</h3>
              <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={adsense.bottomAd.enabled}
                  onChange={(e) =>
                    updateAdSense({
                      bottomAd: { ...adsense.bottomAd, enabled: e.target.checked },
                    })
                  }
                />
                <span>تفعيل</span>
              </label>
            </div>

            <div>
              <label htmlFor="adsense-bottom-slot" className="block text-xs font-bold text-slate-700 mb-1">
                معرف الوحدة الإعلانية (Ad Slot ID)
              </label>
              <input
                id="adsense-bottom-slot"
                type="text"
                dir="ltr"
                placeholder="1234567890"
                value={adsense.bottomAd.slotId}
                onChange={(e) =>
                  updateAdSense({
                    bottomAd: { ...adsense.bottomAd, slotId: e.target.value },
                  })
                }
                className="w-full border border-slate-300 bg-white rounded-lg px-3 py-2 text-sm text-left font-mono"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="adsense-bottom-format" className="block text-xs font-bold text-slate-700 mb-1">
                  شكل الإعلان
                </label>
                <select
                  id="adsense-bottom-format"
                  value={adsense.bottomAd.format}
                  onChange={(e) =>
                    updateAdSense({
                      bottomAd: {
                        ...adsense.bottomAd,
                        format: e.target.value as AdSenseFormat,
                      },
                    })
                  }
                  className="w-full border border-slate-300 bg-white rounded-lg px-2.5 py-2 text-xs font-medium"
                >
                  <option value="horizontal">أفقي (Horizontal)</option>
                  <option value="auto">تلقائي متجاوب (Auto)</option>
                  <option value="rectangle">مستطيل (Rectangle)</option>
                </select>
              </div>
              <div>
                <label htmlFor="adsense-bottom-label" className="block text-xs font-bold text-slate-700 mb-1">
                  تسمية الإعلان
                </label>
                <input
                  id="adsense-bottom-label"
                  type="text"
                  value={adsense.bottomAd.label ?? 'إعلان'}
                  onChange={(e) =>
                    updateAdSense({
                      bottomAd: { ...adsense.bottomAd, label: e.target.value },
                    })
                  }
                  className="w-full border border-slate-300 bg-white rounded-lg px-3 py-2 text-xs"
                />
              </div>
            </div>
          </div>

          {/* Sidebar Ad Card */}
          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#123B5D]">الإعلان الجانبي</h3>
              <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={adsense.sidebarAd.enabled}
                  onChange={(e) =>
                    updateAdSense({
                      sidebarAd: { ...adsense.sidebarAd, enabled: e.target.checked },
                    })
                  }
                />
                <span>تفعيل</span>
              </label>
            </div>

            <div>
              <label htmlFor="adsense-sidebar-slot" className="block text-xs font-bold text-slate-700 mb-1">
                معرف الوحدة الإعلانية (Ad Slot ID)
              </label>
              <input
                id="adsense-sidebar-slot"
                type="text"
                dir="ltr"
                placeholder="0987654321"
                value={adsense.sidebarAd.slotId}
                onChange={(e) =>
                  updateAdSense({
                    sidebarAd: { ...adsense.sidebarAd, slotId: e.target.value },
                  })
                }
                className="w-full border border-slate-300 bg-white rounded-lg px-3 py-2 text-sm text-left font-mono"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label htmlFor="adsense-sidebar-format" className="block text-xs font-bold text-slate-700 mb-1">
                  شكل الإعلان
                </label>
                <select
                  id="adsense-sidebar-format"
                  value={adsense.sidebarAd.format}
                  onChange={(e) =>
                    updateAdSense({
                      sidebarAd: {
                        ...adsense.sidebarAd,
                        format: e.target.value as AdSenseFormat,
                      },
                    })
                  }
                  className="w-full border border-slate-300 bg-white rounded-lg px-2 py-2 text-xs font-medium"
                >
                  <option value="vertical">عمودي (Vertical)</option>
                  <option value="auto">تلقائي (Auto)</option>
                  <option value="rectangle">مستطيل (Rectangle)</option>
                </select>
              </div>
              <div>
                <label htmlFor="adsense-sidebar-position" className="block text-xs font-bold text-slate-700 mb-1">
                  الموضع الجانبي
                </label>
                <select
                  id="adsense-sidebar-position"
                  value={adsense.sidebarAd.position}
                  onChange={(e) =>
                    updateAdSense({
                      sidebarAd: {
                        ...adsense.sidebarAd,
                        position: e.target.value === 'right' ? 'right' : 'left',
                      },
                    })
                  }
                  className="w-full border border-slate-300 bg-white rounded-lg px-2 py-2 text-xs font-medium"
                >
                  <option value="left">يسار الصفحة</option>
                  <option value="right">يمين الصفحة</option>
                </select>
              </div>
              <div>
                <label htmlFor="adsense-sidebar-label" className="block text-xs font-bold text-slate-700 mb-1">
                  تسمية الإعلان
                </label>
                <input
                  id="adsense-sidebar-label"
                  type="text"
                  value={adsense.sidebarAd.label ?? 'إعلان'}
                  onChange={(e) =>
                    updateAdSense({
                      sidebarAd: { ...adsense.sidebarAd, label: e.target.value },
                    })
                  }
                  className="w-full border border-slate-300 bg-white rounded-lg px-2.5 py-2 text-xs"
                />
              </div>
            </div>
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
