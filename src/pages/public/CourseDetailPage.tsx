import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Download } from 'lucide-react';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { EmptyState, LoadingState } from '../../components/common/StateViews';
import { useCatalog } from '../../context/CatalogContext';
import { applySeoMetadata } from '../../lib/seo';

export function CourseDetailPage() {
  const { slug } = useParams();
  const { courses, lessons, digitalLibrary, loading } = useCatalog();

  const course = courses.find((c) => c.slug === slug || c.id === slug);
  const courseLessons = lessons
    .filter((l) => course && l.courseId === course.id && l.isPublished)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const [activeLessonId, setActiveLessonId] = useState<string>('');

  useEffect(() => {
    if (courseLessons.length > 0 && !activeLessonId) {
      setActiveLessonId(courseLessons[0].id);
    }
  }, [courseLessons, activeLessonId]);

  useEffect(() => {
    if (course) {
      applySeoMetadata({
        title: `${course.title} — فضاء التكوين في بوابة التربية`,
        description: course.description,
      });
    }
  }, [course]);

  if (loading && courses.length === 0) {
    return <LoadingState message="جاري تحميل محتوى المسار التكويني..." />;
  }

  if (!course) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-10">
        <EmptyState
          title="المسار التكويني غير موجود"
          description="تأكد من الرابط أو استعرض المسارات المتاحة."
          actionLabel="كل المسارات"
          actionTo="/courses"
        />
      </div>
    );
  }

  const activeLesson =
    courseLessons.find((l) => l.id === activeLessonId) ?? courseLessons[0] ?? null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Breadcrumbs items={[{ label: 'فضاء التكوين', to: '/courses' }, { label: course.title }]} />

      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 mb-8">
        <p className="text-xs font-semibold text-[#2D8FCB] mb-2">{course.targetRole}</p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#123B5D] mb-3">{course.title}</h1>
        <p className="text-sm text-slate-600 leading-relaxed max-w-3xl">{course.description}</p>
      </div>

      {courseLessons.length === 0 ? (
        <EmptyState
          title="لا توجد دروس منشورة في هذا المسار بعد"
          description="تقوم الإدارة حالياً بإعداد الدروس المكتوبة لهذا المسار."
          actionLabel="العودة إلى المسارات"
          actionTo="/courses"
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-4">
            <h2 className="text-sm font-extrabold text-[#123B5D] px-2 pb-3 mb-2 border-b border-slate-100">
              فهرس الدروس ({courseLessons.length})
            </h2>
            <ul className="space-y-1">
              {courseLessons.map((lesson) => (
                <li key={lesson.id}>
                  <button
                    type="button"
                    onClick={() => setActiveLessonId(lesson.id)}
                    className={`w-full text-right px-3 py-2.5 rounded-lg text-sm transition-colors ${
                      activeLesson?.id === lesson.id
                        ? 'bg-[#123B5D] text-white font-bold'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {lesson.title}
                  </button>
                </li>
              ))}
            </ul>
          </aside>

          {activeLesson && (
            <article className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
              <h2 className="text-xl font-extrabold text-[#123B5D] mb-4 pb-4 border-b border-slate-100">
                {activeLesson.title}
              </h2>
              <div className="text-sm text-slate-800 leading-loose whitespace-pre-line mb-6">
                {activeLesson.content}
              </div>

              {activeLesson.resourceIds && activeLesson.resourceIds.length > 0 && (
                <div className="pt-5 border-t border-slate-100">
                  <h3 className="text-sm font-bold text-[#123B5D] mb-3">الموارد المرفقة للتحميل</h3>
                  <div className="flex flex-wrap gap-3">
                    {activeLesson.resourceIds.map((rid) => {
                      const asset = digitalLibrary.find((d) => d.id === rid);
                      if (!asset || asset.accessPolicy !== 'free') return null;
                      return (
                        <a
                          key={rid}
                          href={`/api/digital-assets/${encodeURIComponent(rid)}/download`}
                          className="inline-flex items-center gap-2 px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-[#123B5D] hover:border-[#123B5D]"
                        >
                          <Download className="w-3.5 h-3.5 text-[#006233]" aria-hidden="true" />
                          {asset.title}
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}
            </article>
          )}
        </div>
      )}
    </div>
  );
}
