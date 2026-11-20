import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, BookOpen, CheckCircle2, FileText, GraduationCap } from 'lucide-react';
import { ProductCard } from '../../components/catalog/ProductCard';
import { SafeImage } from '../../components/common/SafeImage';
import { LoadingState } from '../../components/common/StateViews';
import { useCatalog } from '../../context/CatalogContext';
import { applySeoMetadata } from '../../lib/seo';
import { TARGET_ROLES } from '../../types/domain';

export function HomePage() {
  const {
    loading,
    products,
    categories,
    digitalLibrary,
    exams,
    courses,
    articles,
    siteSettings,
  } = useCatalog();
  const [selectedRole, setSelectedRole] = useState<string>(TARGET_ROLES[0]);
  const navigate = useNavigate();

  useEffect(() => {
    applySeoMetadata({
      title: 'بوابة التربية | Bewaba Tarbia — منصة التحضير والتكوين التربوي بالجزائر',
      description: siteSettings.seoDefaults.defaultDescription,
      canonicalPath: '/',
      structuredData: {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: siteSettings.brandNameAr,
        alternateName: siteSettings.brandNameFr,
        description: siteSettings.tagline,
        url: window.location.origin,
      },
    });
  }, [siteSettings]);

  if (loading && products.length === 0) {
    return <LoadingState message="جاري تحميل بوابة التربية..." />;
  }

  const featuredProducts = products.filter((p) => p.isFeatured).slice(0, 6);
  const displayProducts = featuredProducts.length > 0 ? featuredProducts : products.slice(0, 6);
  const freeResources = digitalLibrary.filter((d) => d.accessPolicy === 'free').slice(0, 3);

  return (
    <div>
      {/* Hero Section */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-semibold text-[#2D8FCB] mb-3">
                قطاع التربية الوطنية · الجزائر
              </p>
              <h1 className="text-3xl sm:text-4xl lg:text-[2.65rem] font-extrabold text-[#123B5D] leading-[1.25] mb-5">
                مرجعك المتخصص للتحضير لمسابقات التوظيف والترقية المهنية
              </h1>
              <p className="text-base text-slate-600 leading-relaxed mb-8 max-w-xl">
                تجمع بوابة التربية بين الكتب المرجعية الورقية والرقمية، المكتبة التربوية،
                الاختبارات التفاعلية في التشريع المدرسي وعلوم التربية، ومسارات التكوين المنهجي
                للمترشحين والأساتذة والمديرين.
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  to="/books"
                  className="inline-flex items-center gap-2 px-6 py-3 bg-[#123B5D] text-white text-sm font-bold rounded-lg hover:bg-[#0B2740] transition-colors whitespace-nowrap"
                >
                  <span>اكتشف الكتب</span>
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/tests"
                  className="inline-flex items-center gap-2 px-5 py-3 bg-white border border-slate-300 text-[#123B5D] text-sm font-bold rounded-lg hover:border-[#123B5D] transition-colors whitespace-nowrap"
                >
                  اختبر مستواك
                </Link>
                <a
                  href="#discover-path"
                  className="inline-flex items-center gap-1.5 px-4 py-3 text-sm font-bold text-[#2D8FCB] hover:text-[#123B5D] transition-colors whitespace-nowrap"
                >
                  اكتشف مسارك
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-xl border border-slate-200 bg-gradient-to-br from-[#F8FAFC] via-white to-[#EEF4F9] p-4 sm:p-5">
                <div className="max-w-[460px] mx-auto grid grid-cols-6 gap-2.5 sm:gap-3">
                  {[
                    {
                      slug: 'alqaed-modir-2016-2024',
                      src: '/assets/aistudio/__________________1_4a3a6743.png',
                      alt: 'كتاب القائد للتحضير لمسابقة مدير متوسطة',
                      span: 'col-span-2',
                    },
                    {
                      slug: 'alqaed-modir-madrasa-ibtidaiya',
                      src: '/assets/aistudio/___________________________fc1c861d.png',
                      alt: 'كتاب القائد للتحضير لمسابقة مدير مدرسة ابتدائية',
                      span: 'col-span-2',
                    },
                    {
                      slug: 'dalil-mouchrif-tarbia',
                      src: '/assets/aistudio/____________________909dddf1.png',
                      alt: 'كتاب الدليل لمسابقة مشرف تربية',
                      span: 'col-span-2',
                    },
                    {
                      slug: 'dalil-morabi-moutakhasis',
                      src: '/assets/aistudio/___________________________________________cf15a95f.png',
                      alt: 'كتاب الدليل لمسابقة مربي متخصص في الدعم التربوي',
                      span: 'col-start-2 col-span-2',
                    },
                    {
                      slug: 'almerchad-moustachar-tawjih-2016-2024',
                      src: '/assets/aistudio/_________________75cb5c8b.png',
                      alt: 'كتاب المرشد لمسابقة مستشار محلل للتوجيه والإرشاد المدرسي والمهني',
                      span: 'col-span-2',
                    },
                  ].map((cover) => (
                    <Link
                      key={cover.slug}
                      to={`/books/${cover.slug}`}
                      aria-label={cover.alt}
                      className={`${cover.span} group block aspect-[3/4] bg-white border border-slate-200 rounded-lg p-1 shadow-sm hover:-translate-y-0.5 hover:shadow-md hover:border-[#2D8FCB] transition-all overflow-hidden`}
                    >
                      <SafeImage
                        src={cover.src}
                        alt={cover.alt}
                        loading="eager"
                        className="w-full h-full object-contain"
                      />
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Books & Guides */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl font-extrabold text-[#123B5D]">أبرز الكتب والأدلة التربوية</h2>
            <p className="text-sm text-slate-600 mt-1">
              مراجع متخصصة في التشريع المدرسي، البيداغوجيا، التسيير المالي، والتحضير للمسابقات.
            </p>
          </div>
          <Link
            to="/books"
            className="text-sm font-bold text-[#2D8FCB] hover:text-[#123B5D] whitespace-nowrap shrink-0"
          >
            عرض جميع الكتب
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {displayProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* Role-Based Discovery Pathway & Categories */}
      <section id="discover-path" className="bg-white border-y border-slate-200 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5">
              <p className="text-xs font-semibold text-[#D9A441] mb-2">التوجيه المهني</p>
              <h2 className="text-2xl font-extrabold text-[#123B5D] mb-3">
                اكتشف مسارك حسب الرتبة المستهدفة
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">
                اختر الرتبة أو المسابقة التي تحضّر لها للوصول مباشرة إلى الكتب المناسبة والاختبارات
                التدريبية المرتبطة بها.
              </p>

              <div className="space-y-3">
                <label htmlFor="role-pathway-select" className="block text-sm font-medium text-slate-700">
                  الرتبة المهنية المستهدفة
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    id="role-pathway-select"
                    value={selectedRole}
                    onChange={(e) => setSelectedRole(e.target.value)}
                    className="w-full min-w-0 sm:flex-1 bg-white border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm text-slate-900"
                  >
                    {TARGET_ROLES.map((role) => (
                      <option key={role} value={role}>
                        {role}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => navigate(`/books?role=${encodeURIComponent(selectedRole)}`)}
                    className="px-5 py-2.5 bg-[#123B5D] text-white text-sm font-medium rounded-lg hover:bg-[#0B2740] whitespace-nowrap shrink-0"
                  >
                    عرض المراجع
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-5">
              <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-4">
                <SafeImage
                  src="/assets/aistudio/___________________916257de.png"
                  alt="رتب قطاع التربية المستهدفة في بوابة التربية: أستاذ، مشرف التربية، مربي متخصص، مستشار محلل، مدير متوسطة، مدير مدرسة ابتدائية، مساعد مدير مدرسة ابتدائية"
                  className="w-full max-h-72 object-contain mx-auto"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {categories.map((cat) => (
                  <Link
                    key={cat.id}
                    to={`/categories/${cat.slug}`}
                    className="p-5 bg-[#F8FAFC] border border-slate-200 rounded-xl hover:border-[#2D8FCB] transition-colors"
                  >
                    <h3 className="text-base font-bold text-[#123B5D] mb-1.5">{cat.name}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                      {cat.description}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Digital Library, Interactive Tests & Training Previews */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Interactive Tests */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
            <div className="flex items-center gap-2.5 text-[#123B5D] mb-3">
              <CheckCircle2 className="w-5 h-5 text-[#2D8FCB]" aria-hidden="true" />
              <h2 className="text-lg font-extrabold">الاختبارات التفاعلية</h2>
            </div>
            <p className="text-sm text-slate-600 mb-5 leading-relaxed">
              تدرّب على نماذج الأسئلة متعددة الخيارات مع توقيت اختياري وتصحيح آلي عبر الخادم
              وشرح مرجعي للإجابات.
            </p>
            <ul className="space-y-3 mb-6 flex-1">
              {exams.slice(0, 2).map((exam) => (
                <li key={exam.id} className="pb-3 border-b border-slate-100 last:border-0">
                  <Link
                    to={`/tests/${exam.id}`}
                    className="text-sm font-bold text-[#123B5D] hover:text-[#2D8FCB] block"
                  >
                    {exam.title}
                  </Link>
                  <span className="text-xs text-slate-500">
                    {exam.targetRole} · {exam.durationMinutes} دقيقة
                  </span>
                </li>
              ))}
            </ul>
            <Link
              to="/tests"
              className="inline-flex items-center justify-center px-4 py-2.5 border border-[#123B5D] text-[#123B5D] text-sm font-bold rounded-lg hover:bg-[#123B5D] hover:text-white transition-colors"
            >
              بدء اختبار تجريبي
            </Link>
          </div>

          {/* Digital Library */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
            <div className="flex items-center gap-2.5 text-[#123B5D] mb-3">
              <FileText className="w-5 h-5 text-[#006233]" aria-hidden="true" />
              <h2 className="text-lg font-extrabold">المكتبة الرقمية</h2>
            </div>
            <p className="text-sm text-slate-600 mb-5 leading-relaxed">
              ملخصات مفتوحة ومجانية للتحضير الأولي، إلى جانب الحقائب الرقمية المدفوعة المؤمنة
              بعد التحقق من الدفع.
            </p>
            <ul className="space-y-3 mb-6 flex-1">
              {freeResources.map((asset) => (
                <li key={asset.id} className="pb-3 border-b border-slate-100 last:border-0">
                  <Link
                    to="/digital-library"
                    className="text-sm font-bold text-[#123B5D] hover:text-[#2D8FCB] block"
                  >
                    {asset.title}
                  </Link>
                  <span className="text-xs text-[#006233]">
                    متاح مجاناً · {asset.subject}
                  </span>
                </li>
              ))}
            </ul>
            <Link
              to="/digital-library"
              className="inline-flex items-center justify-center px-4 py-2.5 border border-[#123B5D] text-[#123B5D] text-sm font-bold rounded-lg hover:bg-[#123B5D] hover:text-white transition-colors"
            >
              تصفح المكتبة الرقمية
            </Link>
          </div>

          {/* Training Area */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
            <div className="flex items-center gap-2.5 text-[#123B5D] mb-3">
              <GraduationCap className="w-5 h-5 text-[#D9A441]" aria-hidden="true" />
              <h2 className="text-lg font-extrabold">فضاء التكوين</h2>
            </div>
            <p className="text-sm text-slate-600 mb-5 leading-relaxed">
              مسارات مكتوبة ومهيكلة لتهيئة الأساتذة الجدد والمترشحين للإدارة التربوية مع موارد
              تطبيقية مرفقة.
            </p>
            <ul className="space-y-3 mb-6 flex-1">
              {courses.slice(0, 2).map((course) => (
                <li key={course.id} className="pb-3 border-b border-slate-100 last:border-0">
                  <Link
                    to={`/courses/${course.slug}`}
                    className="text-sm font-bold text-[#123B5D] hover:text-[#2D8FCB] block"
                  >
                    {course.title}
                  </Link>
                  <span className="text-xs text-slate-500">{course.targetRole}</span>
                </li>
              ))}
            </ul>
            <Link
              to="/courses"
              className="inline-flex items-center justify-center px-4 py-2.5 border border-[#123B5D] text-[#123B5D] text-sm font-bold rounded-lg hover:bg-[#123B5D] hover:text-white transition-colors"
            >
              استعراض المسارات
            </Link>
          </div>
        </div>
      </section>

      {/* Latest Educational Articles */}
      <section className="bg-white border-t border-slate-200 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="text-2xl font-extrabold text-[#123B5D]">أحدث المقالات والتوجيهات</h2>
              <p className="text-sm text-slate-600 mt-1">
                شروحات منهجية ومستجدات تربوية موثقة المرجع.
              </p>
            </div>
            <Link
              to="/articles"
              className="text-sm font-bold text-[#2D8FCB] hover:text-[#123B5D] whitespace-nowrap"
            >
              جميع المقالات
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {articles.slice(0, 3).map((article) => (
              <article
                key={article.id}
                className="bg-[#F8FAFC] border border-slate-200 rounded-xl overflow-hidden flex flex-col"
              >
                <Link to={`/articles/${article.slug}`} className="aspect-[4/3] block bg-slate-100">
                  <SafeImage
                    src={article.coverImage}
                    alt={article.title}
                    className="w-full h-full object-cover"
                  />
                </Link>
                <div className="p-5 flex-1 flex flex-col">
                  <div className="text-xs text-slate-500 mb-2">
                    <span>{article.category}</span>
                    {article.sourceReference && (
                      <>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{article.sourceReference}</span>
                      </>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-[#123B5D] mb-2 leading-snug">
                    <Link to={`/articles/${article.slug}`} className="hover:text-[#2D8FCB]">
                      {article.title}
                    </Link>
                  </h3>
                  <p className="text-xs text-slate-600 line-clamp-2 flex-1">{article.excerpt}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Concise FAQ Preview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#123B5D]" aria-hidden="true" />
              <h2 className="text-xl font-extrabold text-[#123B5D]">أسئلة متكررة حول الطلب والتوصيل</h2>
            </div>
            <Link to="/faq" className="text-sm font-bold text-[#2D8FCB] hover:text-[#123B5D]">
              عرض الكل
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {siteSettings.legalPages.faqItems.slice(0, 4).map((item, idx) => (
              <div key={idx} className="border-b border-slate-100 pb-4 md:border-b-0 md:pb-0">
                <h3 className="text-sm font-bold text-[#123B5D] mb-1.5">{item.question}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{item.answer}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
