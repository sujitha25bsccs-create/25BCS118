export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}) {
  const variants = {
    primary:
      'bg-gradient-to-r from-ocean-600 to-ocean-500 hover:from-ocean-700 hover:to-ocean-600 text-white shadow-glow focus:ring-ocean-400/40',
    secondary:
      'bg-white dark:bg-navy-800 hover:bg-ocean-50/70 dark:hover:bg-slate-800 text-ocean-900 dark:text-slate-100 border border-sky-200/80 dark:border-slate-700 shadow-sm focus:ring-ocean-200/60',
    ghost:
      'hover:bg-ocean-50 dark:hover:bg-slate-800 text-ocean-700 dark:text-slate-300 focus:ring-ocean-200/40',
    danger:
      'bg-rose-600 hover:bg-rose-700 text-white shadow-sm focus:ring-rose-500/40',
    soft:
      'bg-mint-50 dark:bg-mint-900/30 hover:bg-mint-100 dark:hover:bg-mint-900/50 text-mint-800 dark:text-mint-300 border border-mint-200/90 dark:border-mint-800/60 focus:ring-mint-300/40',
  };

  const sizes = {
    sm: 'px-3 py-1.5 text-xs font-semibold rounded-xl gap-1.5',
    md: 'px-4 py-2.5 text-sm font-semibold rounded-xl gap-2',
    lg: 'px-5 py-3 text-sm font-bold rounded-2xl gap-2',
    icon: 'p-2 rounded-xl',
  };

  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center transition-all duration-150 active:scale-[0.98] focus:outline-none focus:ring-2 disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
