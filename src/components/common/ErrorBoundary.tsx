import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let message = 'حدث خطأ غير متوقع في عرض الصفحة.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && parsed.operationType) {
        message = 'تعذر إتمام العملية بسبب قيود الصلاحيات أو الاتصال بقاعدة البيانات.';
      }
    } catch {
      if (error.message && error.message.length < 180) {
        message = error.message;
      }
    }
    return { hasError: true, message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] p-6" dir="rtl">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center shadow-sm">
            <h1 className="text-xl font-bold text-[#123B5D] mb-3">تنبيه في النظام</h1>
            <p className="text-slate-600 text-sm mb-6 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              className="px-5 py-2.5 bg-[#123B5D] text-white text-sm font-medium rounded-lg hover:bg-[#0B2740] transition-colors"
            >
              العودة إلى الرئيسية
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
