import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { SafeImage } from '../../components/common/SafeImage';
import { EmptyState, LoadingState } from '../../components/common/StateViews';
import { useCatalog } from '../../context/CatalogContext';
import { formatDzd } from '../../lib/pricing';
import { applySeoMetadata } from '../../lib/seo';

export function CoursesPage() {
  const { courses, lessons, loading } = useCatalog();

  useEffect(() => {
    applySeoMetadata({
      title: 'مسارات التكوين المهني — بوابة التربية',
      description: 'دروس مكتوبة وموارد تكوينية منظمة للأساتذة الجدد وإطارات الإدارة التربوية.',
    });
  }, []);

  if (loading && courses.length === 0) {
    return <LoadingState message="جاري تحميل مسارات التكوين..." />;
  }

  const publishedCourses = courses.filter((c) => c.publicationStatus === 'published');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Breadcrumbs items={[{ label: 'فضاء التكوين' }]} />

      <div className="mb-8">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#123B5D] mb-2">
          مسارات التكوين المهني
        </h1>
        <p className="text-sm text-slate-600 max-w-2xl">
          وحدات تكوينية مكتوبة ومزودة بموارد قابلة للتحميل، مصممة لدعم التأهيل البيداغوجي
          والإداري في قطاع التربية.
        </p>
      </div>

      {publishedCourses.length === 0 ? (
        <EmptyState
          title="لا توجد مسارات تكوين منشورة حالياً"
          description="تابع كتالوج الكتب والمكتبة الرقمية ريثما تُنشر مسارات جديدة."
          actionLabel="تصفح الكتب"
          actionTo="/books"
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {publishedCourses.map((course) => {
            const lessonCount = lessons.filter(
              (l) => l.courseId === course.id && l.isPublished,
            ).length;
            return (
              <article
                key={course.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
              >
                <Link to={`/courses/${course.slug}`} className="aspect-[16/9] block bg-slate-100">
                  <SafeImage
                    src={course.coverImage}
                    alt={course.title}
                    className="w-full h-full object-cover"
                  />
                </Link>
                <div className="p-6 flex-1 flex flex-col">
                  <div className="text-xs text-slate-500 mb-2">
                    <span>{course.targetRole}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="tabular-nums">{lessonCount} دروس مكتوبة</span>
                  </div>
                  <h2 className="text-lg font-bold text-[#123B5D] mb-2">
                    <Link to={`/courses/${course.slug}`} className="hover:text-[#2D8FCB]">
                      {course.title}
                    </Link>
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed mb-5 flex-1">
                    {course.description}
                  </p>
                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-sm font-bold text-[#006233] tabular-nums">
                      {course.price === 0 ? 'مفتوح مجاناً' : formatDzd(course.price)}
                    </span>
                    <Link
                      to={`/courses/${course.slug}`}
                      className="px-4 py-2 bg-[#123B5D] text-white text-xs font-bold rounded-lg hover:bg-[#0B2740]"
                    >
                      عرض الدروس
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
