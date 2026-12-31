import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { Card } from './Card';

export function StatCard({ title, value, subtitle, icon: Icon, trend, trendUp = true, tone = 'aqua' }) {
  const tones = {
    aqua: {
      icon: 'bg-gradient-to-br from-ocean-500 to-ocean-600 text-white shadow-glow',
      bar: 'from-ocean-500 to-ocean-300',
    },
    emerald: {
      icon: 'bg-gradient-to-br from-mint-400 to-mint-600 text-white shadow-mint',
      bar: 'from-mint-400 to-mint-200',
    },
    indigo: {
      icon: 'bg-gradient-to-br from-ocean-600 to-mint-500 text-white shadow-glow',
      bar: 'from-ocean-500 to-mint-400',
    },
    amber: {
      icon: 'bg-gradient-to-br from-amber-400 to-amber-500 text-white shadow-sm',
      bar: 'from-amber-400 to-amber-200',
    },
    rose: {
      icon: 'bg-gradient-to-br from-rose-500 to-rose-600 text-white shadow-sm',
      bar: 'from-rose-500 to-rose-300',
    },
  };

  const t = tones[tone] || tones.aqua;

  return (
    <Card className="relative overflow-hidden group hover:-translate-y-0.5 hover:shadow-soft transition-all duration-200">
      <div className={`absolute top-0 inset-x-0 h-1 bg-gradient-to-r ${t.bar}`} />
      <div className="flex items-start justify-between gap-3 pt-1">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-ocean-700/70 dark:text-sky-300/70">
            {title}
          </p>
          <p className="text-2xl sm:text-[28px] font-extrabold text-ocean-950 dark:text-white mt-2 tabular-nums tracking-tight truncate">
            {value}
          </p>
          <div className="flex items-center gap-2 mt-2.5 flex-wrap">
            {trend && (
              <span
                className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                  trendUp
                    ? 'bg-mint-100 text-mint-800 dark:bg-mint-900/40 dark:text-mint-300'
                    : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                }`}
              >
                {trendUp ? (
                  <ArrowUpRight className="w-3 h-3" />
                ) : (
                  <ArrowDownRight className="w-3 h-3" />
                )}
                {trend}
              </span>
            )}
            {subtitle && (
              <span className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</span>
            )}
          </div>
        </div>
        {Icon && (
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${t.icon}`}
          >
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
    </Card>
  );
}
