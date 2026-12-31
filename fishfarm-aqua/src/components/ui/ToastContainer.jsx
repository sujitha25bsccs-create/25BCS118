import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useFarm } from '../../context/FarmContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useFarm();

  if (toasts.length === 0) return null;

  const styles = {
    success: {
      wrap: 'bg-white dark:bg-navy-800 border-emerald-200 dark:border-emerald-800 text-slate-800 dark:text-slate-100',
      icon: <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />,
    },
    error: {
      wrap: 'bg-white dark:bg-navy-800 border-rose-200 dark:border-rose-800 text-slate-800 dark:text-slate-100',
      icon: <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />,
    },
    info: {
      wrap: 'bg-white dark:bg-navy-800 border-sky-200 dark:border-sky-800 text-slate-800 dark:text-slate-100',
      icon: <Info className="w-4 h-4 text-sky-500 shrink-0" />,
    },
  };

  return (
    <div className="fixed bottom-20 lg:bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      {toasts.map((toast) => {
        const s = styles[toast.type] || styles.success;
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-lg text-sm font-medium ${s.wrap}`}
          >
            {s.icon}
            <span className="flex-1">{toast.message}</span>
            <button
              onClick={() => dismissToast(toast.id)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
