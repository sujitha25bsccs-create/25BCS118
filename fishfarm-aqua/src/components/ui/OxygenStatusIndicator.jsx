import { AlertOctagon, AlertTriangle, CheckCircle2 } from 'lucide-react';

export function getOxygenCondition(value, thresholds) {
  const min = thresholds?.doMin ?? 5.5;
  const critical = thresholds?.doCritical ?? 4.0;
  if (value < critical) return 'critical';
  if (value < min) return 'low';
  return 'normal';
}

const CONFIG = {
  normal: {
    label: 'Normal',
    icon: CheckCircle2,
    pill: 'bg-mint-100 text-mint-800 border-mint-300/80 dark:bg-mint-900/40 dark:text-mint-300 dark:border-mint-700/70',
    dot: 'bg-mint-500',
    stroke: '#22c567',
    bar: 'bg-gradient-to-r from-ocean-500 to-mint-400',
    pulse: false,
  },
  low: {
    label: 'Low',
    icon: AlertTriangle,
    pill: 'bg-amber-50 text-amber-800 border-amber-300/90 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700/70',
    dot: 'bg-amber-500',
    stroke: '#f59e0b',
    bar: 'bg-amber-400',
    pulse: false,
  },
  critical: {
    label: 'Critical',
    icon: AlertOctagon,
    pill: 'bg-rose-50 text-rose-700 border-rose-300/90 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-700/80',
    dot: 'bg-rose-500',
    stroke: '#f43f5e',
    bar: 'bg-rose-500',
    pulse: true,
  },
};

export function getOxygenConfig(condition) {
  return CONFIG[condition] || CONFIG.normal;
}

export function OxygenStatusIndicator({
  value,
  thresholds,
  condition: explicitCondition,
  showValue = false,
  showIcon = true,
  size = 'sm',
  className = '',
}) {
  const condition = explicitCondition || getOxygenCondition(value, thresholds);
  const cfg = CONFIG[condition] || CONFIG.normal;
  const Icon = cfg.icon;

  const sizeClass =
    size === 'md'
      ? 'px-3 py-1 text-xs gap-1.5'
      : 'px-2.5 py-0.5 text-[11px] gap-1.5';

  return (
    <span
      className={`inline-flex items-center font-bold rounded-full border whitespace-nowrap ${cfg.pill} ${sizeClass} ${className}`}
      title={`Oxygen level: ${cfg.label}${typeof value === 'number' ? ` (${value.toFixed(1)} mg/L)` : ''}`}
    >
      <span className="relative flex h-2 w-2 shrink-0">
        {cfg.pulse && (
          <span
            className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${cfg.dot}`}
          />
        )}
        <span className={`relative inline-flex rounded-full h-2 w-2 ${cfg.dot}`} />
      </span>
      {showIcon && <Icon className={size === 'md' ? 'w-3.5 h-3.5 shrink-0' : 'w-3 h-3 shrink-0'} />}
      <span>{cfg.label}</span>
      {showValue && typeof value === 'number' && (
        <span className="tabular-nums opacity-85">· {value.toFixed(1)}</span>
      )}
    </span>
  );
}

export function OxygenStatusLegend({ thresholds, counts = null, className = '' }) {
  const min = thresholds?.doMin ?? 5.5;
  const critical = thresholds?.doCritical ?? 4.0;

  const items = [
    { key: 'normal', range: `≥ ${min} mg/L` },
    { key: 'low', range: `${critical}–${(min - 0.1).toFixed(1)} mg/L` },
    { key: 'critical', range: `< ${critical} mg/L` },
  ];

  return (
    <div className={`flex flex-wrap items-center gap-2.5 ${className}`}>
      {items.map((item) => {
        const cfg = CONFIG[item.key];
        const count = counts ? counts[item.key] : null;
        return (
          <div
            key={item.key}
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold ${cfg.pill}`}
          >
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              {cfg.pulse && (
                <span
                  className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${cfg.dot}`}
                />
              )}
              <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${cfg.dot}`} />
            </span>
            <span className="font-extrabold">{cfg.label}</span>
            <span className="text-[11px] opacity-80 tabular-nums">({item.range})</span>
            {count !== null && (
              <span className="ml-0.5 px-1.5 py-0.5 rounded-md bg-white/70 dark:bg-black/25 text-[11px] font-extrabold tabular-nums">
                {count}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
