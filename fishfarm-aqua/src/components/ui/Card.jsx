export function Card({ children, className = '', padding = 'p-5 sm:p-6', ...props }) {
  return (
    <div
      className={`bg-white/95 dark:bg-navy-900/95 backdrop-blur-sm rounded-3xl border border-sky-100/90 dark:border-slate-800 shadow-card ${padding} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
