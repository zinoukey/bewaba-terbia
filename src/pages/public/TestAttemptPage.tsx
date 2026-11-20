import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Clock, RotateCcw, XCircle } from 'lucide-react';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { EmptyState, LoadingState } from '../../components/common/StateViews';
import { applySeoMetadata } from '../../lib/seo';
import { fetchPublicExam, submitExamAttempt } from '../../services/api.service';
import type { Exam, Question } from '../../types/domain';

interface ExamResultItem {
  questionId: string;
  selectedIndex: number;
  correctAnswerIndex: number;
  isCorrect: boolean;
  explanation: string;
}

export function TestAttemptPage() {
  const { id = '' } = useParams();
  const [exam, setExam] = useState<Exam | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [useTimer, setUseTimer] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    score: number;
    total: number;
    percentage: number;
    results: ExamResultItem[];
  } | null>(null);

  useEffect(() => {
    setLoading(true);
    setResult(null);
    setAnswers({});
    fetchPublicExam(id)
      .then((data: { exam: Exam; questions: Question[] }) => {
        setExam(data.exam);
        setQuestions(data.questions);
        setSecondsLeft(data.exam.durationMinutes * 60);
        applySeoMetadata({
          title: `${data.exam.title} — اختبارات بوابة التربية`,
          description: data.exam.description,
        });
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'تعذر تحميل الاختبار.'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleSubmit = async () => {
    if (!exam || submitting || result) return;
    setSubmitting(true);
    setError(null);
    try {
      const graded = await submitExamAttempt(exam.id, answers);
      setResult(graded);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تصحيح الاختبار.');
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (!useTimer || !exam || result || loading) return;
    if (secondsLeft <= 0) {
      void handleSubmit();
      return;
    }
    const timer = setInterval(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useTimer, exam, result, loading, secondsLeft]);

  const handleRetake = () => {
    setAnswers({});
    setResult(null);
    if (exam) setSecondsLeft(exam.durationMinutes * 60);
  };

  if (loading) {
    return <LoadingState message="جاري تجهيز أسئلة الاختبار..." />;
  }

  if (error || !exam) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-10">
        <EmptyState
          title="تعذر فتح الاختبار"
          description={error || 'الاختبار المطلوب غير متوفر.'}
          actionLabel="العودة إلى الاختبارات"
          actionTo="/tests"
        />
      </div>
    );
  }

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const answeredCount = Object.keys(answers).length;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
      <Breadcrumbs items={[{ label: 'الاختبارات', to: '/tests' }, { label: exam.title }]} />

      <div className="bg-white border border-slate-200 rounded-xl p-6 mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500 mb-1">
            {exam.targetRole} · {exam.subject}
          </p>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#123B5D]">{exam.title}</h1>
        </div>

        {!result && (
          <div className="flex items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={useTimer}
                onChange={(e) => setUseTimer(e.target.checked)}
              />
              <span>مؤقت زمني</span>
            </label>
            {useTimer && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 rounded-lg font-mono text-sm font-bold text-[#123B5D] tabular-nums">
                <Clock className="w-4 h-4 text-[#2D8FCB]" aria-hidden="true" />
                <span>
                  {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {result && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 mb-8">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-6 border-b border-slate-100">
            <div>
              <h2 className="text-xl font-extrabold text-[#123B5D] mb-1">نتيجة الاختبار</h2>
              <p className="text-sm text-slate-600">
                تم تصحيح إجاباتك آلياً على الخادم مع مراجعة الشرح المرجعي.
              </p>
            </div>
            <div className="text-left">
              <p className="text-3xl font-extrabold text-[#123B5D] tabular-nums">
                {result.score} / {result.total}
              </p>
              <p className="text-sm font-bold text-[#006233] tabular-nums">{result.percentage}%</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleRetake}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#123B5D] text-white text-sm font-bold rounded-lg hover:bg-[#0B2740]"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              إعادة الاختبار
            </button>
            <Link
              to="/tests"
              className="px-5 py-2.5 border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:border-[#123B5D]"
            >
              اختبارات أخرى
            </Link>
          </div>
        </div>
      )}

      <div className="space-y-5">
        {questions.map((q, qIdx) => {
          const itemResult = result?.results.find((r) => r.questionId === q.id);
          return (
            <section key={q.id} className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-2">
                <span>
                  السؤال {qIdx + 1} من {questions.length}
                </span>
                {q.sourceReference && <span>المرجع: {q.sourceReference}</span>}
              </div>

              <h2 className="text-base font-bold text-[#123B5D] mb-4 leading-relaxed">
                {q.questionText}
              </h2>

              <div className="space-y-2.5">
                {q.options.map((opt, optIdx) => {
                  const isSelected = answers[q.id] === optIdx;
                  const isCorrectOpt = itemResult?.correctAnswerIndex === optIdx;
                  const isWrongSelected = itemResult && isSelected && !itemResult.isCorrect;

                  let styleClass = 'border-slate-200 hover:border-[#2D8FCB] bg-white';
                  if (itemResult) {
                    if (isCorrectOpt) {
                      styleClass = 'border-[#006233] bg-emerald-50 font-semibold text-[#006233]';
                    } else if (isWrongSelected) {
                      styleClass = 'border-[#D21034] bg-red-50 text-[#D21034]';
                    }
                  } else if (isSelected) {
                    styleClass = 'border-[#123B5D] bg-slate-50 font-semibold';
                  }

                  return (
                    <label
                      key={optIdx}
                      className={`flex items-center justify-between gap-3 border rounded-lg p-3.5 text-sm cursor-pointer transition-colors ${styleClass}`}
                    >
                      <span className="flex items-center gap-3">
                        <input
                          type="radio"
                          name={`question-${q.id}`}
                          disabled={Boolean(result)}
                          checked={isSelected}
                          onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                        />
                        <span>{opt}</span>
                      </span>
                      {itemResult && isCorrectOpt && (
                        <CheckCircle2 className="w-4 h-4 text-[#006233] shrink-0" aria-hidden="true" />
                      )}
                      {itemResult && isWrongSelected && (
                        <XCircle className="w-4 h-4 text-[#D21034] shrink-0" aria-hidden="true" />
                      )}
                    </label>
                  );
                })}
              </div>

              {itemResult && itemResult.explanation && (
                <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-700 leading-relaxed">
                  <strong>التوضيح:</strong> {itemResult.explanation}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {!result && (
        <div className="mt-8 bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <span className="text-sm text-slate-600 tabular-nums">
            تمت الإجابة على {answeredCount} من {questions.length} أسئلة
          </span>
          <button
            type="button"
            disabled={submitting}
            onClick={handleSubmit}
            className="px-6 py-3 bg-[#123B5D] text-white text-sm font-bold rounded-lg hover:bg-[#0B2740] disabled:bg-slate-300"
          >
            {submitting ? 'جاري التصحيح...' : 'تسليم وعرض النتيجة'}
          </button>
        </div>
      )}
    </div>
  );
}
