import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, HelpCircle } from 'lucide-react';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { EmptyState, LoadingState } from '../../components/common/StateViews';
import { useCatalog } from '../../context/CatalogContext';
import { applySeoMetadata } from '../../lib/seo';
import { TARGET_ROLES } from '../../types/domain';

export function TestsPage() {
  const { exams, loading } = useCatalog();
  const [selectedRole, setSelectedRole] = useState('');

  useEffect(() => {
    applySeoMetadata({
      title: 'الاختبارات التفاعلية التجريبية — بوابة التربية',
      description: 'اختبارات تدريبية في التشريع المدرسي وعلوم التربية مع تصحيح آلي وشرح الإجابات.',
    });
  }, []);

  const filteredExams = useMemo(
    () =>
      exams.filter(
        (e) => e.isPublished && (!selectedRole || e.targetRole === selectedRole),
      ),
    [exams, selectedRole],
  );

  if (loading && exams.length === 0) {
    return <LoadingState message="جاري تحميل الاختبارات..." />;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Breadcrumbs items={[{ label: 'الاختبارات التفاعلية' }]} />

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#123B5D] mb-2">
            الاختبارات التفاعلية
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            قيّم جاهزيتك لمسابقات التوظيف والترقية عبر نماذج متعددة الخيارات بتصحيح آلي عبر الخادم
            وشرح بيداغوجي بعد التسليم.
          </p>
        </div>

        <div className="w-full md:w-64">
          <label htmlFor="tests-role-filter" className="block text-xs font-medium text-slate-600 mb-1">
            تصفية حسب الرتبة
          </label>
          <select
            id="tests-role-filter"
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value)}
            className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm"
          >
            <option value="">كل الرتب المهنية</option>
            {TARGET_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filteredExams.length === 0 ? (
        <EmptyState
          title="لا توجد اختبارات متاحة لهذه الرتبة حالياً"
          description="اختر رتبة أخرى أو استعرض جميع الاختبارات التفاعلية."
          actionLabel="عرض جميع الاختبارات"
          onAction={() => setSelectedRole('')}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredExams.map((exam) => (
            <article
              key={exam.id}
              className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
            >
              <div>
                <div className="text-xs text-slate-500 mb-2">
                  <span>{exam.targetRole}</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span>{exam.subject}</span>
                </div>
                <h2 className="text-xl font-bold text-[#123B5D] mb-2">{exam.title}</h2>
                <p className="text-sm text-slate-600 leading-relaxed mb-5">{exam.description}</p>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
                <div className="flex items-center gap-4 text-xs text-slate-600 tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <HelpCircle className="w-4 h-4 text-[#2D8FCB]" aria-hidden="true" />
                    {exam.questionIds.length} أسئلة
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-4 h-4 text-[#D9A441]" aria-hidden="true" />
                    {exam.durationMinutes} دقيقة
                  </span>
                </div>
                <Link
                  to={`/tests/${exam.id}`}
                  className="px-5 py-2 bg-[#123B5D] text-white text-xs font-bold rounded-lg hover:bg-[#0B2740] transition-colors"
                >
                  بدء الاختبار
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
