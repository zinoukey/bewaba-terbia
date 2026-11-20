import { Link } from 'react-router-dom';

export function LoadingState({ message = 'جاري التحميل...' }: { message?: string }) {
  return (
    <div className="py-16 text-center" role="status" aria-live="polite">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto mb-6">
        {[0, 1, 2].map((i) => (
          <div key={i} className="bg-white border border-slate-200 rounded-xl p-4 animate-pulse">
            <div className="aspect-[3/4] bg-slate-100 rounded-lg mb-4" />
            <div className="h-4 bg-slate-200 rounded w-3/4 mb-2" />
            <div className="h-3 bg-slate-100 rounded w-1/2" />
          </div>
        ))}
      </div>
      <p className="text-sm text-slate-500">{message}</p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  actionTo,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  actionTo?: string;
  onAction?: () => void;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-xl mx-auto my-8">
      <h2 className="text-lg font-bold text-[#123B5D] mb-2">{title}</h2>
      <p className="text-sm text-slate-600 mb-6 leading-relaxed">{description}</p>
      {actionLabel && actionTo && (
        <Link
          to={actionTo}
          className="inline-flex items-center justify-center px-5 py-2.5 bg-[#123B5D] text-white text-sm font-medium rounded-lg hover:bg-[#0B2740] transition-colors"
        >
          {actionLabel}
        </Link>
      )}
      {actionLabel && onAction && !actionTo && (
        <button
          type="button"
          onClick={onAction}
          className="inline-flex items-center justify-center px-5 py-2.5 bg-[#123B5D] text-white text-sm font-medium rounded-lg hover:bg-[#0B2740] transition-colors"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
