import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { SafeImage } from '../../components/common/SafeImage';
import { EmptyState, LoadingState } from '../../components/common/StateViews';
import { useCatalog } from '../../context/CatalogContext';
import { applySeoMetadata } from '../../lib/seo';

export function ArticlesPage() {
  const { articles, loading } = useCatalog();
  const [selectedCategory, setSelectedCategory] = useState('');

  useEffect(() => {
    applySeoMetadata({
      title: 'المقالات والتحديثات التربوية — بوابة التربية',
      description: 'مقالات منهجية وشروحات في التشريع المدرسي، علوم التربية، وتنظيم المسابقات.',
    });
  }, []);

  if (loading && articles.length === 0) {
    return <LoadingState message="جاري تحميل المقالات..." />;
  }

  const published = articles.filter((a) => a.publicationStatus === 'published');
  const categories = Array.from(new Set(published.map((a) => a.category)));
  const visible = selectedCategory
    ? published.filter((a) => a.category === selectedCategory)
    : published;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Breadcrumbs items={[{ label: 'المقالات والتحديثات' }]} />

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#123B5D] mb-2">
            المقالات والتحديثات التربوية
          </h1>
          <p className="text-sm text-slate-600">
            قراءات مرجعية وتوجيهات عملية لمواكبة المسابقات والعمل التربوي.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setSelectedCategory('')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border ${
              selectedCategory === ''
                ? 'bg-[#123B5D] text-white border-[#123B5D]'
                : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            الكل
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border ${
                selectedCategory === cat
                  ? 'bg-[#123B5D] text-white border-[#123B5D]'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title="لا توجد مقالات منشورة"
          description="سيتم نشر المقالات التربوية هنا فور اعتمادها."
          actionLabel="العودة إلى الرئيسية"
          actionTo="/"
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {visible.map((article) => (
            <article
              key={article.id}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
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
                <h2 className="text-base font-bold text-[#123B5D] mb-2 leading-snug">
                  <Link to={`/articles/${article.slug}`} className="hover:text-[#2D8FCB]">
                    {article.title}
                  </Link>
                </h2>
                <p className="text-xs text-slate-600 line-clamp-3 flex-1">{article.excerpt}</p>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function ArticleDetailPage() {
  const { slug } = useParams();
  const { articles, loading } = useCatalog();
  const article = articles.find((a) => a.slug === slug || a.id === slug);

  useEffect(() => {
    if (article) {
      applySeoMetadata({
        title: `${article.title} — بوابة التربية`,
        description: article.excerpt,
        ogType: 'article',
        canonicalPath: `/articles/${article.slug}`,
        structuredData: {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: article.title,
          description: article.excerpt,
          datePublished: article.publishedAt,
        },
      });
    }
  }, [article]);

  if (loading && articles.length === 0) {
    return <LoadingState message="جاري تحميل المقال..." />;
  }

  if (!article) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-10">
        <EmptyState
          title="المقال غير موجود"
          description="تعذر العثور على المقال المطلوب."
          actionLabel="كل المقالات"
          actionTo="/articles"
        />
      </div>
    );
  }

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
      <Breadcrumbs items={[{ label: 'المقالات', to: '/articles' }, { label: article.title }]} />

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="aspect-[16/9] bg-slate-100">
          <SafeImage
            src={article.coverImage}
            alt={article.title}
            loading="eager"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="p-6 sm:p-10">
          <div className="text-xs text-slate-500 mb-3">
            <span>{article.category}</span>
            {article.sourceReference && (
              <>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span>المرجع: {article.sourceReference}</span>
              </>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#123B5D] leading-snug mb-6">
            {article.title}
          </h1>
          <div className="text-base text-slate-800 leading-loose whitespace-pre-line">
            {article.content}
          </div>
        </div>
      </div>
    </article>
  );
}
