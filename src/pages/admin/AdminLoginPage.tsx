import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Copy, ExternalLink, Lock, RefreshCw, ShieldCheck } from 'lucide-react';
import { BOOTSTRAPPED_ADMIN_EMAIL, useAuth } from '../../context/AuthContext';
import { applySeoMetadata } from '../../lib/seo';

export function AdminLoginPage() {
  const {
    user,
    isAdmin,
    authReady,
    authBusy,
    authError,
    authDiagnostic,
    signInWithGoogle,
    signInWithGoogleRedirect,
    recheckAdminSession,
    signOutAdmin,
  } = useAuth();
  const navigate = useNavigate();
  const [copiedUid, setCopiedUid] = useState(false);
  const [serverReady, setServerReady] = useState<'checking' | 'ready' | 'error'>('checking');

  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
  const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
  const loginTabUrl = typeof window !== 'undefined' ? `${window.location.origin}/admin/login` : '/admin/login';

  useEffect(() => {
    applySeoMetadata({
      title: 'دخول الإدارة — بوابة التربية',
      description: 'تسجيل دخول المسؤولين المعتمدين لإدارة منصة بوابة التربية.',
      noIndex: true,
    });
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((res) => {
        if (!active) return;
        setServerReady(res.ok ? 'ready' : 'error');
      })
      .catch(() => {
        if (!active) return;
        setServerReady('error');
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (authReady && user && isAdmin) {
      navigate('/admin/dashboard', { replace: true });
    }
  }, [authReady, user, isAdmin, navigate]);

  const handleCopyUid = async () => {
    if (!user?.uid) return;
    try {
      await navigator.clipboard.writeText(user.uid);
      setCopiedUid(true);
      setTimeout(() => setCopiedUid(false), 2500);
    } catch {
      // Clipboard may be blocked in restricted contexts
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4" dir="rtl">
      <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
        <div className="space-y-3">
          <div className="flex justify-center pb-2 border-b border-slate-100">
            <img
              src="/assets/aistudio/___________________9b95d322.png"
              alt="شعار بوابة التربية"
              className="h-20 w-auto object-contain"
            />
          </div>
          <div className="flex items-center gap-2.5 text-[#123B5D] mb-2">
            <Lock className="w-5 h-5 text-[#2D8FCB]" aria-hidden="true" />
            <h1 className="text-xl font-extrabold">بوابة الإدارة المحمية</h1>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            هذا القسم مخصص للمسؤولين المعتمدين فقط عبر مصادقة Google. لا تتاح هنا أي صلاحية للتسجيل العام.
          </p>
        </div>

        {/* Admin Auth Setup Summary */}
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#123B5D]">
              <ShieldCheck className="w-4 h-4 text-[#006233]" aria-hidden="true" />
              إعداد دخول المدير المعتمد
            </span>
            <span
              className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                serverReady === 'ready'
                  ? 'bg-emerald-50 text-[#006233]'
                  : serverReady === 'error'
                    ? 'bg-red-50 text-[#D21034]'
                    : 'bg-slate-200 text-slate-600'
              }`}
            >
              {serverReady === 'ready'
                ? 'خادم التحقق جاهز'
                : serverReady === 'error'
                  ? 'تعذر الاتصال بالخادم'
                  : 'جاري الفحص...'}
            </span>
          </div>
          <p className="text-slate-600">
            حساب المدير العام المهيأ:{' '}
            <strong dir="ltr" className="font-mono text-[#123B5D]">
              {BOOTSTRAPPED_ADMIN_EMAIL}
            </strong>
          </p>
          <p className="text-slate-500">
            ويمكن للمشرفين المضافين في قسم إدارة المشرفين الدخول بنفس الطريقة بحساب Google المعتمد لكل منهم.
          </p>
        </div>

        {authError && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 text-[#D21034] rounded-lg p-3.5 text-xs font-medium leading-relaxed space-y-2"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span>{authError}</span>
              {authDiagnostic?.code && (
                <code dir="ltr" className="px-1.5 py-0.5 bg-white/80 rounded border border-red-200 font-mono text-[11px]">
                  {authDiagnostic.code}
                </code>
              )}
            </div>
            {authDiagnostic?.suggestAuthorizedDomain && currentHost && (
              <p className="text-[11px] text-slate-700">
                في لوحة Firebase Console افتح <strong>Authentication ← Settings ← Authorized domains</strong> وأضف النطاق:{' '}
                <code dir="ltr" className="font-mono bg-white px-1 py-0.5 rounded border border-slate-200">
                  {currentHost}
                </code>
              </p>
            )}
          </div>
        )}

        {user && !isAdmin ? (
          <div className="space-y-4">
            <p className="text-xs text-slate-600 leading-relaxed">
              أنت مسجل حالياً بالبريد: <strong dir="ltr">{user.email}</strong>، وهو غير مدرج ضمن
              قائمة المسؤولين المفعلين.
            </p>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2">
              <p className="text-[11px] font-bold text-[#123B5D]">
                لتفعيل هذا الحساب من طرف المدير العام، انسخ معرف UID وأرسله له لإضافته من قسم إدارة المشرفين:
              </p>
              <div className="flex items-center gap-2">
                <code
                  dir="ltr"
                  className="flex-1 bg-white border border-slate-200 rounded px-2.5 py-1.5 text-[11px] font-mono text-slate-800 select-all overflow-x-auto"
                >
                  {user.uid}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopyUid()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#123B5D] text-white text-[11px] font-bold rounded hover:bg-[#0B2740] shrink-0"
                >
                  {copiedUid ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedUid ? 'تم النسخ' : 'نسخ UID'}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void recheckAdminSession()}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 bg-[#123B5D] text-white text-xs font-bold rounded-lg hover:bg-[#0B2740] disabled:opacity-50"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                إعادة فحص الصلاحيات
              </button>
              <button
                type="button"
                onClick={() => void signOutAdmin()}
                className="py-2.5 px-3 bg-slate-100 text-slate-800 text-xs font-bold rounded-lg hover:bg-slate-200"
              >
                تسجيل الخروج وحساب آخر
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <button
              type="button"
              disabled={!authReady || authBusy}
              onClick={() => void signInWithGoogle()}
              className="w-full py-3 px-4 bg-[#123B5D] text-white text-sm font-bold rounded-lg hover:bg-[#0B2740] transition-colors disabled:opacity-50"
            >
              {authBusy ? 'جاري فتح نافذة Google...' : 'تسجيل الدخول بحساب Google المعتمد'}
            </button>

            {(isInIframe || authDiagnostic?.suggestNewTab) && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2 text-xs text-slate-600">
                <p>
                  في حال حظر المتصفح للنوافذ المنبثقة داخل إطار المعاينة، يمكنك فتح صفحة الدخول في علامة تبويب مستقلة أو استخدام إعادة التوجيه:
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={loginTabUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 text-[#123B5D] font-bold rounded-lg hover:border-[#123B5D]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    فتح في علامة تبويب مستقلة
                  </a>
                  {!isInIframe && (
                    <button
                      type="button"
                      disabled={!authReady || authBusy}
                      onClick={() => void signInWithGoogleRedirect()}
                      className="px-3 py-1.5 bg-white border border-slate-300 text-slate-700 font-bold rounded-lg hover:border-[#123B5D] disabled:opacity-50"
                    >
                      الدخول بإعادة التوجيه
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="pt-4 border-t border-slate-100 text-center">
          <Link to="/" className="text-xs font-medium text-[#2D8FCB] hover:underline">
            العودة إلى واجهة المتجر
          </Link>
        </div>
      </div>
    </div>
  );
}
