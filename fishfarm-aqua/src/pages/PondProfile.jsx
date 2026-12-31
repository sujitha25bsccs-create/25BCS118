import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Droplets,
  Edit2,
  Fish,
  Maximize2,
  Scale,
  Thermometer,
  Trash2,
  User,
  UtensilsCrossed,
  Waves,
} from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useFarm } from '../context/FarmContext';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { StatCard } from '../components/ui/StatCard';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { OxygenStatusIndicator } from '../components/ui/OxygenStatusIndicator';
import { selectClass } from '../components/ui/FormField';
import { PondFormModal } from '../components/ponds/PondFormModal';
import { STATUS_LABELS } from '../components/ponds/PondCard';
import {
  evaluateWaterReading,
  formatCurrency,
  formatDate,
  formatNumber,
  formatShortDate,
  formatWeight,
  getDaysSince,
  getDaysUntil,
} from '../utils/formatters';

export function PondProfile({ pondId, onBack, onSelectPond }) {
  const { state, dispatch, notify } = useFarm();
  const isDark = state.settings.theme === 'dark';
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const pond = useMemo(
    () => state.ponds.find((p) => p.id === pondId) || state.ponds[0] || null,
    [state.ponds, pondId]
  );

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

  if (!pond) {
    return (
      <Card className="text-center py-14">
        <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
          No pond profile found.
        </p>
        <Button className="mt-4" onClick={onBack}>
          <ArrowLeft className="w-4 h-4" /> Back to Ponds
        </Button>
      </Card>
    );
  }

  const waterEval = evaluateWaterReading(pond.waterParams, state.settings.thresholds);
  const daysOfCulture = getDaysSince(pond.stockDate);
  const daysToHarvest = getDaysUntil(pond.targetHarvestDate);
  const density = pond.volumeM3 > 0 ? (pond.biomassKg / pond.volumeM3).toFixed(2) : '0.00';

  const chartData = waterLogs.map((l) => ({
    label: formatShortDate(l.date),
    DO: l.dissolvedOxygen,
    pH: l.ph,
    Temp: l.temperature,
  }));

  const handleSave = (payload) => {
    dispatch({
      type: 'UPDATE_POND',
      payload: {
        ...pond,
        ...payload,
        lastUpdated: new Date().toISOString(),
      },
    });
    setEditOpen(false);
    notify(`Updated profile for ${payload.name}`);
  };

  return (
    <div className="space-y-6">
      {/* Navigation & Pond Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Button variant="secondary" size="sm" onClick={onBack}>
          <ArrowLeft className="w-4 h-4" /> Back to All Ponds
        </Button>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Switch Profile:
          </span>
          <select
            className={`${selectClass} w-auto py-2 text-xs font-semibold`}
            value={pond.id}
            onChange={(e) => onSelectPond(e.target.value)}
          >
            {state.ponds.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} — {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Individual Pond Profile Hero Card */}
      <div className="relative overflow-hidden rounded-3xl bg-hero-gradient text-white p-6 sm:p-8 shadow-soft">
        <div className="pointer-events-none absolute -top-24 -right-12 w-72 h-72 rounded-full bg-mint-300/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/4 w-64 h-64 rounded-full bg-sky-300/20 blur-3xl" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4 min-w-0">
            <div className="w-16 h-16 rounded-2xl bg-white/15 border border-white/25 backdrop-blur-sm flex items-center justify-center text-xl font-extrabold shrink-0 shadow-md">
              {pond.code}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-mint-400/25 text-mint-100 border border-mint-300/30">
                  Pond Profile
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/15 text-white border border-white/20">
                  {STATUS_LABELS[pond.status]}
                </span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-2 truncate">
                {pond.name}
              </h2>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs sm:text-sm text-sky-100/95 mt-2">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Fish className="w-4 h-4 text-mint-300" />
                  {pond.species}
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Maximize2 className="w-4 h-4 text-mint-300" />
                  {formatNumber(pond.areaSqm)} m² · {formatNumber(pond.volumeM3)} m³
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Calendar className="w-4 h-4 text-mint-300" />
                  Stocked: {formatDate(pond.stockDate)}
                  {daysOfCulture !== null && (
                    <span className="ml-1 px-2 py-0.5 rounded-full bg-white/15 text-[11px] text-mint-200 font-bold">
                      Day {daysOfCulture}
                    </span>
                  )}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={() => setEditOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-mint-400 hover:bg-mint-300 text-ocean-950 font-bold text-sm shadow-mint transition-all"
            >
              <Edit2 className="w-4 h-4" /> Edit Profile
            </button>
            <button
              onClick={() => setDeleteOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-rose-500/90 text-white font-semibold text-sm border border-white/25 transition-all"
            >
              <Trash2 className="w-4 h-4" /> Delete
            </button>
          </div>
        </div>
      </div>

      {/* Core Profile Specifications Card */}
      <Card>
        <div className="flex items-center justify-between gap-2 mb-4">
          <h3 className="text-base font-extrabold text-ocean-950 dark:text-white flex items-center gap-2">
            <Waves className="w-4 h-4 text-ocean-600" /> Pond Profile Specifications
          </h3>
          <div className="flex items-center gap-2">
            <OxygenStatusIndicator
              value={pond.waterParams.dissolvedOxygen}
              thresholds={state.settings.thresholds}
              size="md"
            />
            <Badge variant={waterEval.severity} dot>
              Water: {waterEval.severity}
            </Badge>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Pond Name', value: pond.name, sub: `Unit Code: ${pond.code}` },
            {
              label: 'Pond Size',
              value: `${formatNumber(pond.areaSqm)} m²`,
              sub: `Volume: ${formatNumber(pond.volumeM3)} m³ · ${pond.type}`,
            },
            {
              label: 'Fish Species',
              value: pond.species,
              sub: `Density: ${density} kg/m³`,
            },
            {
              label: 'Stocking Date',
              value: formatDate(pond.stockDate),
              sub:
                daysOfCulture !== null
                  ? `Days of culture: ${daysOfCulture} days`
                  : 'Not currently stocked',
            },
            {
              label: 'Target Harvest Date',
              value: formatDate(pond.targetHarvestDate),
              sub:
                daysToHarvest !== null
                  ? daysToHarvest >= 0
                    ? `In ${daysToHarvest} days`
                    : `${Math.abs(daysToHarvest)} days past target`
                  : 'Not scheduled',
            },
            {
              label: 'Assigned Caretaker',
              value: pond.caretaker,
              sub: 'Primary technician',
            },
            {
              label: 'Average Fish Weight',
              value: `${pond.avgWeightG} g`,
              sub: 'Latest sample average',
            },
            {
              label: 'Current Status',
              value: STATUS_LABELS[pond.status],
              sub: pond.lastUpdated
                ? `Updated ${formatDate(pond.lastUpdated)}`
                : 'Live record',
            },
          ].map((spec) => (
            <div
              key={spec.label}
              className="p-4 rounded-2xl bg-ocean-50/50 dark:bg-navy-800/70 border border-sky-100 dark:border-slate-700/70"
            >
              <p className="text-[10px] font-bold uppercase tracking-wider text-ocean-700/70 dark:text-sky-300">
                {spec.label}
              </p>
              <p className="text-sm font-extrabold text-ocean-950 dark:text-white mt-1 truncate">
                {spec.value}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {spec.sub}
              </p>
            </div>
          ))}
        </div>

        {pond.notes && (
          <div className="mt-4 p-4 rounded-2xl bg-mint-50/60 dark:bg-mint-900/20 border border-mint-200/70 dark:border-mint-800/50">
            <p className="text-[11px] font-bold uppercase tracking-wider text-mint-800 dark:text-mint-300 mb-1">
              Pond Notes
            </p>
            <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
              {pond.notes}
            </p>
          </div>
        )}
      </Card>

      {/* Stock KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Fish Population"
          value={formatNumber(pond.fishCount)}
          subtitle="Current live stock"
          icon={Fish}
          tone="aqua"
        />
        <StatCard
          title="Estimated Biomass"
          value={formatWeight(pond.biomassKg)}
          subtitle={`${density} kg/m³ density`}
          icon={Scale}
          tone="indigo"
        />
        <StatCard
          title="Dissolved Oxygen"
          value={`${pond.waterParams.dissolvedOxygen} mg/L`}
          trend={`pH ${pond.waterParams.ph}`}
          trendUp={pond.waterParams.dissolvedOxygen >= state.settings.thresholds.doMin}
          subtitle={`${pond.waterParams.temperature}°C water temp`}
          icon={Droplets}
          tone="emerald"
        />
        <StatCard
          title="Survival Rate"
          value={`${pond.survivalRate}%`}
          trend={pond.survivalRate >= 90 ? 'Healthy' : 'Monitor'}
          trendUp={pond.survivalRate >= 90}
          subtitle="Since stocking date"
          icon={User}
          tone={pond.survivalRate >= 90 ? 'emerald' : 'amber'}
        />
      </div>

      {/* Water Trend + Parameters */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2">
          <h3 className="text-base font-extrabold text-ocean-950 dark:text-white mb-1">
            Water Quality Trend — {pond.code}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Historical Dissolved Oxygen, pH, and Temperature readings
          </p>
          {chartData.length < 2 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">
              Log at least 2 water quality readings for {pond.name} to view trends.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 5, right: 16, left: -12, bottom: 0 }}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={isDark ? '#1e3a4d' : '#dff2fe'}
                  />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line type="monotone" dataKey="DO" stroke="#027bbd" strokeWidth={2.5} />
                  <Line type="monotone" dataKey="pH" stroke="#22c567" strokeWidth={2.5} />
                  <Line type="monotone" dataKey="Temp" stroke="#35b7f1" strokeWidth={2.5} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card>
          <h3 className="text-base font-extrabold text-ocean-950 dark:text-white mb-1">
            Current Water Parameters
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Latest recorded values
          </p>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'Dissolved O₂', val: `${pond.waterParams.dissolvedOxygen} mg/L`, icon: Droplets },
              { label: 'Temperature', val: `${pond.waterParams.temperature} °C`, icon: Thermometer },
              { label: 'pH Level', val: pond.waterParams.ph, icon: Waves },
              { label: 'Ammonia (NH₃)', val: `${pond.waterParams.ammonia} mg/L`, icon: Droplets },
              { label: 'Salinity', val: `${pond.waterParams.salinity} ppt`, icon: Waves },
              { label: 'Nitrite', val: `${pond.waterParams.nitrite} mg/L`, icon: Droplets },
            ].map((item) => (
              <div
                key={item.label}
                className="p-3 rounded-2xl bg-ocean-50/50 dark:bg-navy-800/70 border border-sky-100 dark:border-slate-700"
              >
                <p className="text-[10px] font-bold uppercase text-slate-400">{item.label}</p>
                <p className="text-sm font-extrabold text-ocean-950 dark:text-white mt-0.5 tabular-nums">
                  {item.val}
                </p>
              </div>
            ))}
          </div>
          {waterEval.issues.length > 0 && (
            <div className="mt-4 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-1">
              {waterEval.issues.map((i, idx) => (
                <p key={idx} className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                  • {i.msg}
                </p>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Feeding, Harvest & Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card>
          <h3 className="text-sm font-extrabold text-ocean-950 dark:text-white flex items-center gap-2 mb-3">
            <UtensilsCrossed className="w-4 h-4 text-ocean-600" /> Recent Feeding ({feedLogs.length})
          </h3>
          {feedLogs.length === 0 ? (
            <p className="text-xs text-slate-400">No feeding logs yet.</p>
          ) : (
            <div className="space-y-2">
              {feedLogs.slice(0, 5).map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-ocean-50/50 dark:bg-navy-800/60"
                >
                  <div>
                    <p className="font-bold">{log.feedType}</p>
                    <p className="text-slate-500">
                      {formatDate(log.date)} · {log.time}
                    </p>
                  </div>
                  <span className="font-extrabold tabular-nums">{log.quantityKg} kg</span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <h3 className="text-sm font-extrabold text-ocean-950 dark:text-white flex items-center gap-2 mb-3">
            <Scale className="w-4 h-4 text-mint-600" /> Harvest History ({harvests.length})
          </h3>
          {harvests.length === 0 ? (
            <p className="text-xs text-slate-400">No harvests logged yet.</p>
          ) : (
            <div className="space-y-2">
              {harvests.map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-mint-50/60 dark:bg-mint-900/20 border border-mint-200/50"
                >
                  <div>
                    <p className="font-bold">
                      {formatWeight(h.weightKg)} · Grade {h.grade}
                    </p>
                    <p className="text-slate-500">{formatDate(h.date)}</p>
                  </div>
                  <span className="font-extrabold tabular-nums text-mint-700 dark:text-mint-300">
                    {formatCurrency(h.revenue, state.settings.currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <h3 className="text-sm font-extrabold text-ocean-950 dark:text-white flex items-center gap-2 mb-3">
            <CheckCircle2 className="w-4 h-4 text-ocean-600" /> Linked Tasks ({tasks.length})
          </h3>
          {tasks.length === 0 ? (
            <p className="text-xs text-slate-400">No tasks assigned to this pond.</p>
          ) : (
            <div className="space-y-2">
              {tasks.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-2 text-xs p-2.5 rounded-xl bg-ocean-50/50 dark:bg-navy-800/60"
                >
                  <span className={t.completed ? 'line-through text-slate-400' : 'font-semibold'}>
                    {t.title}
                  </span>
                  <Badge variant={t.priority === 'high' ? 'critical' : 'neutral'}>
                    {t.priority}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <PondFormModal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        onSave={handleSave}
        editingPond={pond}
        existingCodes={state.ponds.map((p) => p.code)}
      />

      <ConfirmDialog
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete pond profile?"
        message={`This will remove "${pond.name}" (${pond.code}) from your active ponds list. Historical harvest records are preserved.`}
        confirmText="Delete Pond"
        onConfirm={() => {
          dispatch({ type: 'DELETE_POND', payload: pond.id });
          notify(`Deleted ${pond.name}`, 'info');
          onBack();
        }}
      />
    </div>
  );
}
