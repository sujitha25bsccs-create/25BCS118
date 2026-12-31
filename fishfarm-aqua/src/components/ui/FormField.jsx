export function FormField({ label, error, hint, children, className = '' }) {
  return (
    <div className={className}>
      {label && (
        <label className="block text-xs font-bold text-ocean-900/80 dark:text-sky-100/85 mb-1.5">
          {label}
        </label>
      )}
      {children}
      {error && <p className="text-xs text-rose-500 mt-1">{error}</p>}
      {hint && !error && <p className="text-xs text-slate-400 mt-1">{hint}</p>}
    </div>
  );
}

export const inputClass =
  'w-full px-3.5 py-2.5 text-sm rounded-xl border border-sky-200/80 dark:border-slate-700 bg-white dark:bg-navy-800 text-ocean-950 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-ocean-400/35 focus:border-ocean-500 transition-all';

export const selectClass =
  'w-full px-3.5 py-2.5 text-sm rounded-xl border border-sky-200/80 dark:border-slate-700 bg-white dark:bg-navy-800 text-ocean-950 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-ocean-400/35 focus:border-ocean-500 transition-all';
