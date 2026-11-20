import { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { EmptyState, LoadingState } from '../../components/common/StateViews';
import { ProductCard } from '../../components/catalog/ProductCard';
import { useCatalog } from '../../context/CatalogContext';
import { applySeoMetadata } from '../../lib/seo';
import { TARGET_ROLES, type ProductFormat } from '../../types/domain';

export function BooksPage() {
  const { slug: categorySlug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { products, categories, loading } = useCatalog();

  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') ?? '');
  const [selectedRole, setSelectedRole] = useState(searchParams.get('role') ?? '');
  const [selectedFormat, setSelectedFormat] = useState<string>(searchParams.get('format') ?? '');
  const [maxPrice, setMaxPrice] = useState<string>(searchParams.get('maxPrice') ?? '');
  const [sortBy, setSortBy] = useState<string>(searchParams.get('sort') ?? 'newest');

  const activeCategoryObj = useMemo(
    () => categories.find((c) => c.slug === categorySlug),
    [categories, categorySlug],
  );

  useEffect(() => {
    if (activeCategoryObj) {
      setSelectedCategory(activeCategoryObj.id);
    } else if (!categorySlug) {
      setSelectedCategory(searchParams.get('category') ?? '');
    }
  }, [activeCategoryObj, categorySlug, searchParams]);

  useEffect(() => {
    const title = activeCategoryObj
      ? `${activeCategoryObj.name} — كتب وأدلة بوابة التربية`
      : 'كتالوج الكتب والأدلة التربوية — بوابة التربية';
    const description =
      activeCategoryObj?.description ||
      'تصفح وابحث في كتب مسابقات التوظيف، الترقية المهنية، التشريع المدرسي، والنسخ الرقمية في بوابة التربية.';
    applySeoMetadata({ title, description });
  }, [activeCategoryObj]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const maxP = maxPrice ? Number(maxPrice) : null;

    const list = products.filter((p) => {
      if (!p.isPublished) return false;
      if (selectedCategory && p.categoryId !== selectedCategory) return false;
      if (selectedRole && p.targetRole !== selectedRole) return false;
      if (selectedFormat && p.format !== (selectedFormat as ProductFormat)) return false;
      if (maxP !== null && !Number.isNaN(maxP) && p.price > maxP) return false;
      if (q) {
        const hay = `${p.title} ${p.shortDescription} ${p.description} ${p.targetRole} ${p.examType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'price_asc') return a.price - b.price;
      if (sortBy === 'price_desc') return b.price - a.price;
      if (sortBy === 'bestseller') return (b.salesCount ?? 0) - (a.salesCount ?? 0);
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });
  }, [products, query, selectedCategory, selectedRole, selectedFormat, maxPrice, sortBy]);

  const resetFilters = () => {
    setQuery('');
    setSelectedCategory(activeCategoryObj?.id ?? '');
    setSelectedRole('');
    setSelectedFormat('');
    setMaxPrice('');
    setSortBy('newest');
    setSearchParams({});
  };

  if (loading && products.length === 0) {
    return <LoadingState message="جاري تحميل الكتالوج..." />;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Breadcrumbs
        items={
          activeCategoryObj
            ? [{ label: 'الكتب والأدلة', to: '/books' }, { label: activeCategoryObj.name }]
            : [{ label: 'الكتب والأدلة' }]
        }
      />

      <div className="mb-8">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#123B5D] mb-2">
          {activeCategoryObj ? activeCategoryObj.name : 'الكتب والأدلة التربوية'}
        </h1>
        <p className="text-sm text-slate-600 max-w-2xl">
          {activeCategoryObj
            ? activeCategoryObj.description
            : 'تصفح المراجع الورقية والرقمية المصنفة حسب الرتبة المهنية ونوع المسابقة، مع إمكانية التصفية والطلب المباشر.'}
        </p>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 mb-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="lg:col-span-2">
            <label htmlFor="books-search" className="block text-xs font-medium text-slate-600 mb-1">
              كلمة البحث
            </label>
            <input
              id="books-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="عنوان الكتاب، الموضوع، أو المسابقة..."
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>

          {!activeCategoryObj && (
            <div>
              <label htmlFor="filter-category" className="block text-xs font-medium text-slate-600 mb-1">
                التصنيف
              </label>
              <select
                id="filter-category"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
              >
                <option value="">جميع التصنيفات</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="filter-role" className="block text-xs font-medium text-slate-600 mb-1">
              الرتبة المهنية
            </label>
            <select
              id="filter-role"
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              <option value="">جميع الرتب</option>
              {TARGET_ROLES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-format" className="block text-xs font-medium text-slate-600 mb-1">
              الصيغة
            </label>
            <select
              id="filter-format"
              value={selectedFormat}
              onChange={(e) => setSelectedFormat(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              <option value="">كل الصيغ</option>
              <option value="physical">كتاب ورقي</option>
              <option value="digital">نسخة رقمية</option>
              <option value="bundle">حزمة (ورقي + رقمي)</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-sort" className="block text-xs font-medium text-slate-600 mb-1">
              الترتيب
            </label>
            <select
              id="filter-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              <option value="newest">الأحدث إضافة</option>
              <option value="price_asc">السعر: من الأقل</option>
              <option value="price_desc">السعر: من الأعلى</option>
              <option value="bestseller">الأكثر طلباً (حسب المبيعات المسجلة)</option>
            </select>
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-3">
            <label htmlFor="filter-max-price" className="whitespace-nowrap">
              السعر الأقصى (دج):
            </label>
            <input
              id="filter-max-price"
              type="number"
              min={0}
              step={100}
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="مثال: 2500"
              className="w-28 border border-slate-300 rounded-md px-2.5 py-1 text-xs tabular-nums"
            />
          </div>
          <div className="flex items-center gap-4">
            <span className="tabular-nums">عدد النتائج: {filteredProducts.length}</span>
            <button
              type="button"
              onClick={resetFilters}
              className="text-[#2D8FCB] hover:text-[#123B5D] font-medium"
            >
              إعادة ضبط التصفية
            </button>
          </div>
        </div>
      </div>

      {filteredProducts.length === 0 ? (
        <EmptyState
          title="لا توجد كتب مطابقة لخيارات البحث"
          description="جرّب إزالة بعض الفلاتر أو البحث بكلمات أوسع للعثور على المرجع المطلوب."
          actionLabel="عرض كل الكتب"
          onAction={resetFilters}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
