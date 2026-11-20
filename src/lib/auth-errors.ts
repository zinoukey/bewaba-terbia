export interface AuthDiagnosticError {
  message: string;
  code?: string;
  suggestNewTab: boolean;
  suggestAuthorizedDomain: boolean;
}

function extractErrorCode(err: unknown): string | undefined {
  if (!err || typeof err !== 'object') return undefined;
  if ('code' in err && typeof (err as { code?: unknown }).code === 'string') {
    return (err as { code: string }).code;
  }
  const msg = 'message' in err && typeof (err as { message?: unknown }).message === 'string'
    ? (err as { message: string }).message
    : '';
  const match = msg.match(/auth\/[a-z0-9-]+/i);
  return match ? match[0].toLowerCase() : undefined;
}

export function mapFirebaseAuthError(err: unknown, hostname?: string): AuthDiagnosticError {
  const code = extractErrorCode(err);

  switch (code) {
    case 'auth/popup-closed-by-user':
      return {
        code,
        message: 'تم إغلاق نافذة تسجيل الدخول قبل إتمام المصادقة.',
        suggestNewTab: false,
        suggestAuthorizedDomain: false,
      };
    case 'auth/cancelled-popup-request':
      return {
        code,
        message: 'تم إلغاء الطلب السابق لفتح نافذة تسجيل الدخول. يمكنك المحاولة مرة أخرى.',
        suggestNewTab: false,
        suggestAuthorizedDomain: false,
      };
    case 'auth/popup-blocked':
      return {
        code,
        message:
          'حظر المتصفح أو إطار المعاينة النافذة المنبثقة لتسجيل الدخول. اسمح بالنوافذ المنبثقة أو افتح صفحة الدخول في علامة تبويب مستقلة.',
        suggestNewTab: true,
        suggestAuthorizedDomain: false,
      };
    case 'auth/unauthorized-domain':
      return {
        code,
        message: `النطاق الحالي (${hostname || 'المستخدم حالياً'}) غير مضاف في النطاقات المصرح بها (Authorized Domains) ضمن إعدادات Firebase Authentication.`,
        suggestNewTab: true,
        suggestAuthorizedDomain: true,
      };
    case 'auth/operation-not-allowed':
      return {
        code,
        message: 'تسجيل الدخول عبر Google غير مفعل حالياً في إعدادات Firebase Authentication.',
        suggestNewTab: false,
        suggestAuthorizedDomain: false,
      };
    case 'auth/network-request-failed':
      return {
        code,
        message: 'تعذر الاتصال بخدمة المصادقة. تحقق من الاتصال بالإنترنت ثم أعد المحاولة.',
        suggestNewTab: false,
        suggestAuthorizedDomain: false,
      };
    case 'auth/user-disabled':
      return {
        code,
        message: 'هذا الحساب معطل حالياً في Firebase Authentication.',
        suggestNewTab: false,
        suggestAuthorizedDomain: false,
      };
    case 'auth/account-exists-with-different-credential':
      return {
        code,
        message: 'يوجد حساب مسجل مسبقاً لنفس البريد الإلكتروني بطريقة مصادقة أخرى.',
        suggestNewTab: false,
        suggestAuthorizedDomain: false,
      };
    default:
      return {
        code,
        message: code
          ? `تعذر تسجيل الدخول عبر Google (${code}).`
          : 'تعذر تسجيل الدخول عبر Google. يرجى المحاولة مرة أخرى.',
        suggestNewTab: true,
        suggestAuthorizedDomain: false,
      };
  }
}
