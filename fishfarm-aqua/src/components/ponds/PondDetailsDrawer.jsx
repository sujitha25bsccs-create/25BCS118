import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Droplets,
  Edit2,
  Scale,
  Trash2,
  User,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge } from '../ui/Badge';
import {
  evaluateWaterReading,
  formatCurrency,
  formatDate,
  formatNumber,
  formatShortDate,
  formatWeight,
} from '../../utils/formatters';
import { STATUS_LABELS } from './PondCard';

export function PondDetailsDrawer({
  pond,
  state,
  onClose,
  onEdit,
  onDelete,
}) {
  const [tab, setTab] = useState('overview');
  const isDark = state.settings.theme === 'dark';

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    if (pond) {
      setTab('overview');
      document.addEventListener('keydown', onKey);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [pond, onClose]);

  const waterLogs = useMemo(() => {
    if (!pond) return [];
    return state.waterLogs
      .filter((l) => l.pondId === pond.id)
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [pond, state.waterLogs]);

  const feedLogs = useMemo(
    () => (pond ? state.feedingLogs.filter((l) => l.pondId === pond.id) : []),
    [pond, state.feedingLogs]
  );

  const harvests = useMemo(
    () => (pond ? state.harvests.filter((h) => h.pondId === pond.id) : []),
    [pond, state.harvests]
  );

  const tasks = useMemo(
    () => (pond ? state.tasks.filter((t) => t.pondId === pond.id) : []),
    [pond, state.tasks]
  );

  if (!pond) return null;

  const waterEval = evaluateWaterReading(pond.waterParams, state.settings.thresholds);
  const density = pond.volumeM3 > 0 ? (pond.biomassKg / pond.volumeM3).toFixed(2) : '0.00';

  const chartData = waterLogs.map((l) => ({
    label: formatShortDate(l.date),
    DO: l.dissolvedOxygen,
    pH: l.ph,
  }));

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-ocean-950/50 backdrop-blur-sm"
        onClick={onClose}
      />
      <aside className="relative z-10 w-full max-w-xl bg-white dark:bg-navy-900 h-full shadow-2xl flex flex-col border-l border-sky-100 dark:border-slate-800">
        {/* Hero Header */}
        <div className="relative overflow-hidden bg-hero-gradient text-white p-6 shrink-0">
          <div className="pointer-events-none absolute -top-16 -right-12 w-48 h-48 rounded-full bg-mint-300/20 blur-2xl" />
          <div className="relative flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/25 backdrop-blur-sm text-white font-extrabold text-base flex items-center justify-center shrink-0">
                {pond.code}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-lg font-extrabold truncate">{pond.name}</h2>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-white/15 text-mint-200 border border-white/20">
                    {STATUS_LABELS[pond.status]}
                  </span>
                </div>
                <p className="text-xs text-sky-100/90 mt-0.5">
                  {pond.species} · {pond.type}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl text-white/80 hover:text-white hover:bg-white/15 transition-colors"
              aria-label="Close drawer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="relative flex items-center gap-2 mt-5">
            <button
              onClick={() => onEdit(pond)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-mint-400 hover:bg-mint-300 text-ocean-950 font-bold text-xs shadow-sm transition-colors"
            >
              <Edit2 className="w-3.5 h-3.5" /> Edit Pond
            </button>
            <button
              onClick={() => onDelete(pond)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-rose-500/90 text-white font-semibold text-xs border border-white/20 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-3 border-b border-sky-100 dark:border-slate-800 flex items-center gap-1 shrink-0 bg-ocean-50/30 dark:bg-navy-900">
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'water', label: `Water Quality (${waterLogs.length})` },
            { id: 'activity', label: `Activity (${feedLogs.length + harvests.length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-colors ${
                tab === t.id
                  ? 'border-ocean-600 text-ocean-700 dark:border-mint-400 dark:text-mint-300'
                  : 'border-transparent text-slate-500 hover:text-ocean-700 dark:hover:text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto scrollbar-thin p-6 space-y-5">
          {tab === 'overview' && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[
                  { label: 'Total Biomass', value: formatWeight(pond.biomassKg) },
                  { label: 'Fish Population', value: formatNumber(pond.fishCount) },
                  { label: 'Avg Weight', value: `${pond.avgWeightG} g` },
                  { label: 'Survival Rate', value: `${pond.survivalRate}%` },
                  { label: 'Density', value: `${density} kg/m³` },
                  { label: 'Volume / Area', value: `${formatNumber(pond.volumeM3)} m³` },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="p-3.5 rounded-2xl bg-ocean-50/60 dark:bg-navy-800/70 border border-sky-100/80 dark:border-slate-700/70"
                  >
                    <p className="text-[10px] font-bold uppercase tracking-wider text-ocean-700/70 dark:text-slate-400">
                      {m.label}
                    </p>
                    <p className="text-base font-extrabold text-ocean-950 dark:text-white mt-1 tabular-nums">
                      {m.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="p-4 rounded-2xl border border-sky-100 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 text-slate-500">
                    <User className="w-3.5 h-3.5 text-ocean-500" /> Assigned Caretaker
                  </span>
                  <span className="font-bold text-ocean-950 dark:text-white">{pond.caretaker}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 text-slate-500">
                    <Calendar className="w-3.5 h-3.5 text-ocean-500" /> Stocked Date
                  </span>
                  <span className="font-bold text-ocean-950 dark:text-white">
                    {formatDate(pond.stockDate)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 text-slate-500">
                    <Scale className="w-3.5 h-3.5 text-mint-600" /> Target Harvest
                  </span>
                  <span className="font-bold text-ocean-950 dark:text-white">
                    {formatDate(pond.targetHarvestDate)}
                  </span>
                </div>
              </div>

              {/* Water status snapshot */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-ocean-50/70 to-mint-50/70 dark:from-ocean-950/50 dark:to-mint-900/20 border border-mint-200/70 dark:border-ocean-800">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-ocean-900 dark:text-sky-200 flex items-center gap-1.5">
                    <Droplets className="w-3.5 h-3.5 text-ocean-600" /> Water Health Snapshot
                  </h4>
                  <Badge variant={waterEval.severity} dot>
                    {waterEval.severity}
                  </Badge>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="bg-white/90 dark:bg-navy-900 rounded-xl p-2.5">
                    <p className="text-[10px] text-slate-400">Oxygen (DO)</p>
                    <p className="text-sm font-extrabold tabular-nums">
                      {pond.waterParams.dissolvedOxygen} mg/L
                    </p>
                  </div>
                  <div className="bg-white/90 dark:bg-navy-900 rounded-xl p-2.5">
                    <p className="text-[10px] text-slate-400">pH</p>
                    <p className="text-sm font-extrabold tabular-nums">{pond.waterParams.ph}</p>
                  </div>
                  <div className="bg-white/90 dark:bg-navy-900 rounded-xl p-2.5">
                    <p className="text-[10px] text-slate-400">Temp</p>
                    <p className="text-sm font-extrabold tabular-nums">
                      {pond.waterParams.temperature}°C
                    </p>
                  </div>
                </div>
                {waterEval.issues.length > 0 && (
                  <div className="mt-3 space-y-1">
                    {waterEval.issues.map((issue, idx) => (
                      <p key={idx} className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                        • {issue.msg}
                      </p>
                    ))}
                  </div>
                )}
              </div>

              {pond.notes && (
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-navy-800/60 border border-slate-200/70 dark:border-slate-800">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Notes
                  </p>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {pond.notes}
                  </p>
                </div>
              )}

              {tasks.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Linked Tasks ({tasks.length})
                  </h4>
                  <div className="space-y-1.5">
                    {tasks.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-ocean-50/40 dark:bg-navy-800/60 text-xs"
                      >
                        <span className="flex items-center gap-2 font-medium">
                          <CheckCircle2
                            className={`w-3.5 h-3.5 ${
                              t.completed ? 'text-mint-500' : 'text-slate-300'
                            }`}
                          />
                          <span className={t.completed ? 'line-through text-slate-400' : ''}>
                            {t.title}
                          </span>
                        </span>
                        <Badge variant={t.priority === 'high' ? 'critical' : 'neutral'}>
                          {t.priority}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {tab === 'water' && (
            <>
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  { label: 'pH', val: pond.waterParams.ph },
                  { label: 'DO (mg/L)', val: pond.waterParams.dissolvedOxygen },
                  { label: 'Temp (°C)', val: pond.waterParams.temperature },
                  { label: 'Ammonia', val: pond.waterParams.ammonia },
                  { label: 'Salinity', val: `${pond.waterParams.salinity} ppt` },
                  { label: 'Nitrite', val: pond.waterParams.nitrite },
                ].map((param) => (
                  <div
                    key={param.label}
                    className="p-3 rounded-2xl border border-sky-100 dark:border-slate-700 bg-ocean-50/40 dark:bg-navy-800/60 text-center"
                  >
                    <p className="text-[10px] font-bold uppercase text-slate-400">{param.label}</p>
                    <p className="text-sm font-extrabold tabular-nums mt-0.5">{param.val}</p>
                  </div>
                ))}
              </div>

              {chartData.length >= 2 && (
                <div className="p-4 rounded-2xl border border-sky-100 dark:border-slate-800">
                  <h4 className="text-xs font-bold text-ocean-950 dark:text-white mb-3">
                    Oxygen & pH Trend
                  </h4>
                  <div className="h-44">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData}>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke={isDark ? '#1e3a4d' : '#dff2fe'}
                        />
                        <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} width={28} />
                        <Tooltip />
                        <Line type="monotone" dataKey="DO" stroke="#027bbd" strokeWidth={2.5} />
                        <Line type="monotone" dataKey="pH" stroke="#22c567" strokeWidth={2.5} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Historical Readings
                </h4>
                {waterLogs.length === 0 ? (
                  <p className="text-xs text-slate-400">No historical water logs for this pond yet.</p>
                ) : (
                  [...waterLogs].reverse().map((l) => (
                    <div
                      key={l.id}
                      className="p-3 rounded-xl bg-ocean-50/40 dark:bg-navy-800/60 border border-sky-100/70 dark:border-slate-800 text-xs"
                    >
                      <div className="flex items-center justify-between font-bold">
                        <span>{formatDate(l.date)}</span>
                        <span className="tabular-nums text-ocean-700 dark:text-mint-300">
                          DO {l.dissolvedOxygen} · pH {l.ph} · {l.temperature}°C
                        </span>
                      </div>
                      {l.note && <p className="text-slate-500 mt-1">{l.note}</p>}
                    </div>
                  ))
                )}
              </div>
            </>
          )}

          {tab === 'activity' && (
            <div className="space-y-5">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                  <UtensilsCrossed className="w-3.5 h-3.5 text-ocean-500" /> Recent Feeding
                </h4>
                {feedLogs.length === 0 ? (
                  <p className="text-xs text-slate-400">No feeding sessions recorded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {feedLogs.map((log) => (
                      <div
                        key={log.id}
                        className="flex items-center justify-between text-xs p-3 rounded-xl bg-ocean-50/40 dark:bg-navy-800/60"
                      >
                        <div>
                          <p className="font-bold">{log.feedType}</p>
                          <p className="text-slate-500">
                            {formatDate(log.date)} · {log.time} · {log.recordedBy}
                          </p>
                        </div>
                        <span className="font-extrabold tabular-nums text-ocean-800 dark:text-mint-300">
                          {log.quantityKg} kg
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                  <Scale className="w-3.5 h-3.5 text-mint-600" /> Harvest History
                </h4>
                {harvests.length === 0 ? (
                  <p className="text-xs text-slate-400">No harvests logged for this pond yet.</p>
                ) : (
                  <div className="space-y-2">
                    {harvests.map((h) => (
                      <div
                        key={h.id}
                        className="flex items-center justify-between text-xs p-3 rounded-xl bg-mint-50/60 dark:bg-mint-900/20 border border-mint-200/60 dark:border-mint-800/50"
                      >
                        <div>
                          <p className="font-bold">
                            {formatWeight(h.weightKg)} · Grade {h.grade}
                          </p>
                          <p className="text-slate-500">
                            {formatDate(h.date)} · {h.buyer}
                          </p>
                        </div>
                        <span className="font-extrabold tabular-nums text-mint-700 dark:text-mint-300">
                          {formatCurrency(h.revenue, state.settings.currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
