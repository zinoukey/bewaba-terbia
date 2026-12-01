import { Link } from 'react-router-dom';
import { useCatalog } from '../../context/CatalogContext';

export function Footer() {
  const { siteSettings, categories } = useCatalog();

  return (
    <footer className="bg-[#0B2740] text-slate-200 border-t border-slate-800 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <div className="bg-white rounded-lg p-1.5 shrink-0">
                <img
                  src="/assets/aistudio/___________________9b95d322.png"
                  alt="شعار بوابة التربية"
                  className="h-12 w-auto object-contain"
                />
              </div>
              <h2 className="text-lg font-bold text-white">{siteSettings.brandNameAr}</h2>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed mb-4">
              {siteSettings.tagline}
            </p>
            <p className="text-xs text-slate-400">
              {siteSettings.contactAddress}
            </p>
          </div>

          <div>
            <h3 className="text-sm font-bold text-white mb-3">التصنيفات الرئيسية</h3>
            <ul className="space-y-2 text-sm text-slate-300">
              {categories.slice(0, 5).map((cat) => (
                <li key={cat.id}>
                  <Link
                    to={`/categories/${cat.slug}`}
                    className="hover:text-[#D9A441] transition-colors"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold text-white mb-3">روابط المنصة</h3>
            <ul className="space-y-2 text-sm text-slate-300">
              <li>
                <Link to="/exam-documents" className="hover:text-[#D9A441] transition-colors">
                  بنك الفروض والاختبارات PDF
                </Link>
              </li>
              <li>
                <Link to="/track-order" className="hover:text-[#D9A441] transition-colors">
                  تتبع طلبك
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-[#D9A441] transition-colors">
                  عن بوابة التربية
                </Link>
              </li>
              <li>
                <Link to="/faq" className="hover:text-[#D9A441] transition-colors">
                  الأسئلة الشائعة
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-[#D9A441] transition-colors">
                  اتصل بنا
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-[#D9A441] transition-colors">
                  سياسة الخصوصية
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-[#D9A441] transition-colors">
                  الشروط والأحكام
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold text-white mb-3">التواصل والإدارة</h3>
            <ul className="space-y-2 text-sm text-slate-300">
              <li>البريد: {siteSettings.contactEmail}</li>
              <li className="tabular-nums" dir="ltr">
                {siteSettings.contactPhone}
              </li>
              {siteSettings.socialLinks?.facebook && (
                <li>
                  <a
                    href={siteSettings.socialLinks.facebook}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[#D9A441]"
                  >
                    فيسبوك
                  </a>
                </li>
              )}
              {siteSettings.socialLinks?.telegram && (
                <li>
                  <a
                    href={siteSettings.socialLinks.telegram}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[#D9A441]"
                  >
                    تيليغرام
                  </a>
                </li>
              )}
              <li className="pt-2">
                <Link to="/admin/login" className="text-xs text-slate-400 hover:text-white">
                  دخول الإدارة
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-slate-800 mt-10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p>© {new Date().getFullYear()} بوابة التربية — Bewaba Tarbia. جميع الحقوق محفوظة.</p>
          <p>العملة المعتمدة: الدينار الجزائري (DZD)</p>
        </div>
      </div>
    </footer>
  );
}
