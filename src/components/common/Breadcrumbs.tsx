import { Link } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav aria-label="مسار التنقل" className="mb-6 text-xs text-slate-500 flex items-center flex-wrap gap-2">
      <Link to="/" className="hover:text-[#123B5D] transition-colors">
        الرئيسية
      </Link>
      {items.map((item, idx) => (
        <span key={`${item.label}-${idx}`} className="inline-flex items-center gap-2">
          <ChevronLeft className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
          {item.to ? (
            <Link to={item.to} className="hover:text-[#123B5D] transition-colors">
              {item.label}
            </Link>
          ) : (
            <span className="text-[#123B5D] font-medium">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
