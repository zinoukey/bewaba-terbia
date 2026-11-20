import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { EmptyState } from '../../components/common/StateViews';
import { ProductCard } from '../../components/catalog/ProductCard';
import { useCatalog } from '../../context/CatalogContext';
import { applySeoMetadata } from '../../lib/seo';

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') ?? '';
  const [term, setTerm] = useState(initialQuery);
  const { products, articles, digitalLibrary, exams, courses } = useCatalog();

  useEffect(() => {
    setTerm(searchParams.get('q') ?? '');
  }, [searchParams]);

  useEffect(() => {
    applySeoMetadata({
      title: term ? `نتائج البحث: ${term} — بوابة التربية` : 'البحث في بوابة التربية',
      description: 'ابحث في كتب المسابقات التربوية، المكتبة الرقمية، الاختبارات التفاعلية، والمقالات.',
    });
  }, [term]);

  const q = term.trim().toLowerCase();

  const results = useMemo(() => {
    if (!q) {
      return { products: [], articles: [], digitalLibrary: [], exams: [], courses: [] };
    }
    return {
      products: products.filter((p) =>
        `${p.title} ${p.shortDescription} ${p.targetRole} ${p.examType}`.toLowerCase().includes(q),
      ),
      articles: articles.filter((a) =>
        `${a.title} ${a.excerpt} ${a.category}`.toLowerCase().includes(q),
      ),
      digitalLibrary: digitalLibrary.filter((d) =>
        `${d.title} ${d.description} ${d.targetRole} ${d.subject}`.toLowerCase().includes(q),
      ),
      exams: exams.filter((e) =>
        `${e.title} ${e.description} ${e.targetRole} ${e.subject}`.toLowerCase().includes(q),
      ),
      courses: courses.filter((c) =>
        `${c.title} ${c.description} ${c.targetRole}`.toLowerCase().includes(q),
      ),
    };
  }, [q, products, articles, digitalLibrary, exams, courses]);

  const totalMatches =
    results.products.length +
    results.articles.length +
    results.digitalLibrary.length +
    results.exams.length +
    results.courses.length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchParams(term.trim() ? { q: term.trim() } : {});
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Breadcrumbs items={[{ label: 'البحث' }]} />

      <h1 className="text-2xl sm:text-3xl font-extrabold text-[#123B5D] mb-4">
        البحث الشامل في المنصة
      </h1>

      <form onSubmit={handleSubmit} className="max-w-2xl flex gap-2 mb-8">
        <label htmlFor="site-search-box" className="sr-only">
          عبارة البحث
        </label>
        <input
          id="site-search-box"
          type="search"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="اكتب عنوان كتاب، رتبة مهنية، موضوع تشريع، أو اختبار..."
          className="flex-1 bg-white border border-slate-300 rounded-lg px-4 py-2.5 text-sm"
        />
        <button
          type="submit"
          className="px-6 py-2.5 bg-[#123B5D] text-white text-sm font-bold rounded-lg hover:bg-[#0B2740]"
        >
          بحث
        </button>
      </form>

      {!q ? (
        <EmptyState
          title="ابدأ بكتابة كلمة البحث"
          description="يمكنك البحث عن الكتب الورقية والرقمية، المقالات التربوية، الاختبارات التجريبية، والمواد التعليمية."
          actionLabel="تصفح كل الكتب"
          actionTo="/books"
        />
      ) : totalMatches === 0 ? (
        <EmptyState
          title="لم يتم العثور على نتائج مطابقة"
          description={`لا توجد عناصر تطابق "${term}". جرّب كلمات مفتاحية أقصر مثل "التشريع" أو "الأساتذة".`}
          actionLabel="العودة إلى الكتالوج"
          actionTo="/books"
        />
      ) : (
        <div className="space-y-10">
          {results.products.length > 0 && (
            <section>
              <h2 className="text-lg font-extrabold text-[#123B5D] mb-4">
                الكتب والأدلة ({results.products.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {results.products.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
            </section>
          )}

          {results.exams.length > 0 && (
            <section>
              <h2 className="text-lg font-extrabold text-[#123B5D] mb-4">
                الاختبارات التفاعلية ({results.exams.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {results.exams.map((e) => (
                  <Link
                    key={e.id}
                    to={`/tests/${e.id}`}
                    className="p-5 bg-white border border-slate-200 rounded-xl hover:border-[#2D8FCB]"
                  >
                    <h3 className="font-bold text-[#123B5D] mb-1">{e.title}</h3>
                    <p className="text-xs text-slate-600">{e.description}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {results.digitalLibrary.length > 0 && (
            <section>
              <h2 className="text-lg font-extrabold text-[#123B5D] mb-4">
                المكتبة الرقمية ({results.digitalLibrary.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {results.digitalLibrary.map((d) => (
                  <Link
                    key={d.id}
                    to="/digital-library"
                    className="p-5 bg-white border border-slate-200 rounded-xl hover:border-[#2D8FCB]"
                  >
                    <h3 className="font-bold text-[#123B5D] mb-1">{d.title}</h3>
                    <p className="text-xs text-slate-600">{d.description}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {results.articles.length > 0 && (
            <section>
              <h2 className="text-lg font-extrabold text-[#123B5D] mb-4">
                المقالات ({results.articles.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {results.articles.map((a) => (
                  <Link
                    key={a.id}
                    to={`/articles/${a.slug}`}
                    className="p-5 bg-white border border-slate-200 rounded-xl hover:border-[#2D8FCB]"
                  >
                    <h3 className="font-bold text-[#123B5D] mb-1">{a.title}</h3>
                    <p className="text-xs text-slate-600">{a.excerpt}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {results.courses.length > 0 && (
            <section>
              <h2 className="text-lg font-extrabold text-[#123B5D] mb-4">
                مسارات التكوين ({results.courses.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {results.courses.map((c) => (
                  <Link
                    key={c.id}
                    to={`/courses/${c.slug}`}
                    className="p-5 bg-white border border-slate-200 rounded-xl hover:border-[#2D8FCB]"
                  >
                    <h3 className="font-bold text-[#123B5D] mb-1">{c.title}</h3>
                    <p className="text-xs text-slate-600">{c.description}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
