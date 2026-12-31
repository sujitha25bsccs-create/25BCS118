const STYLES = {
  optimal: 'bg-mint-100/90 text-mint-800 border-mint-200 dark:bg-mint-900/40 dark:text-mint-300 dark:border-mint-800/60',
  active: 'bg-ocean-50 text-ocean-700 border-ocean-200 dark:bg-ocean-950/60 dark:text-sky-300 dark:border-ocean-800/60',
  harvest_ready: 'bg-gradient-to-r from-ocean-50 to-mint-50 text-ocean-800 border-mint-200 dark:from-ocean-950 dark:to-mint-950 dark:text-mint-300 dark:border-ocean-800/60',
  warning: 'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60',
  attention: 'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60',
  critical: 'bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60',
  maintenance: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  info: 'bg-sky-50 text-ocean-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60',
  neutral: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
};

const DOTS = {
  optimal: 'bg-mint-500',
  active: 'bg-ocean-500',
  harvest_ready: 'bg-mint-500',
  warning: 'bg-amber-500',
  attention: 'bg-amber-500',
  critical: 'bg-rose-500',
  maintenance: 'bg-slate-400',
  info: 'bg-ocean-500',
  neutral: 'bg-slate-400',
};

export function Badge({ children, variant = 'neutral', dot = false, className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-semibold rounded-full border whitespace-nowrap ${STYLES[variant] || STYLES.neutral} ${className}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${DOTS[variant] || DOTS.neutral}`} />}
      {children}
    </span>
  );
}
