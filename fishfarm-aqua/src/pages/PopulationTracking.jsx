import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Download,
  Fish,
  Plus,
  Scale,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useFarm } from '../context/FarmContext';
import { SPECIES_OPTIONS } from '../data/seedData';
import { Card } from '../components/ui/Card';
import { StatCard } from '../components/ui/StatCard';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { SearchInput } from '../components/ui/SearchInput';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { FormField, inputClass, selectClass } from '../components/ui/FormField';
import {
  exportToCSV,
  formatCurrency,
  formatDate,
  formatNumber,
  formatShortDate,
  formatWeight,
  generateId,
} from '../utils/formatters';

const EVENT_META = {
  stocking: { label: 'Stocking', variant: 'active', icon: Plus },
  growth: { label: 'Growth', variant: 'optimal', icon: TrendingUp },
  transfer: { label: 'Transfer', variant: 'info', icon: ArrowLeftRight },
  harvest: { label: 'Harvest', variant: 'harvest_ready', icon: Scale },
};

export function PopulationTracking() {
  const { state, dispatch, notify } = useFarm();
  const isDark = state.settings.theme === 'dark';
  const logs = state.populationLogs || [];

  const [typeFilter, setTypeFilter] = useState('all');
  const [pondFilter, setPondFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [growthPondId, setGrowthPondId] = useState('pond-5');

  const [modalOpen, setModalOpen] = useState(false);
  const [eventType, setEventType] = useState('stocking');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    pondId: state.ponds[0]?.id || '',
    toPondId: state.ponds[1]?.id || '',
    species: state.ponds[0]?.species || SPECIES_OPTIONS[0],
    count: 1000,
    avgWeightG: 50,
    mortalityCount: 0,
    survivalRate: 95,
    sourceBatch: '',
    pricePerKg: 5.0,
    buyer: '',
    grade: 'A',
    recordedBy: state.settings.manager,
    note: '',
  });

  const openModal = (type, defaultPondId = null) => {
    const pond = state.ponds.find((p) => p.id === (defaultPondId || state.ponds[0]?.id));
    const otherPond = state.ponds.find((p) => p.id !== pond?.id);
    setEventType(type);
    setForm({
      date: new Date().toISOString().slice(0, 10),
      pondId: pond?.id || '',
      toPondId: otherPond?.id || '',
      species: pond?.species || SPECIES_OPTIONS[0],
      count: type === 'growth' ? pond?.fishCount || 0 : type === 'stocking' ? 2000 : 500,
      avgWeightG:
        type === 'stocking'
          ? 15
          : pond?.avgWeightG || 200,
      mortalityCount: 0,
      survivalRate: pond?.survivalRate || 95,
      sourceBatch: '',
      pricePerKg: 5.0,
      buyer: '',
      grade: 'A',
      recordedBy: state.settings.manager,
      note: '',
    });
    setModalOpen(true);
  };

  // KPI metrics
  const kpis = useMemo(() => {
    const livePop = state.ponds.reduce((s, p) => s + (p.fishCount || 0), 0);
    const totalStocked = logs
      .filter((l) => l.type === 'stocking')
      .reduce((s, l) => s + Number(l.count || 0), 0);
    const totalTransferred = logs
      .filter((l) => l.type === 'transfer')
      .reduce((s, l) => s + Number(l.count || 0), 0);
    const totalHarvested = logs
      .filter((l) => l.type === 'harvest')
      .reduce((s, l) => s + Number(l.count || 0), 0);
    const totalHarvestWeightKg = logs
      .filter((l) => l.type === 'harvest')
      .reduce((s, l) => s + Number(l.weightKg || 0), 0);

    return {
      livePop,
      totalStocked,
      totalTransferred,
      totalHarvested,
      totalHarvestWeightKg,
    };
  }, [state.ponds, logs]);

  // Population by pond bar chart
  const pondPopChart = useMemo(() => {
    return state.ponds
      .filter((p) => p.fishCount > 0)
      .map((p) => ({
        code: p.code,
        species: p.species,
        count: p.fishCount,
        biomass: p.biomassKg,
      }));
  }, [state.ponds]);

  // Growth curve for selected pond
  const growthSeries = useMemo(() => {
    const list = logs
      .filter(
        (l) =>
          l.pondId === growthPondId &&
          (l.type === 'stocking' || l.type === 'growth' || l.type === 'harvest')
      )
      .sort((a, b) => a.date.localeCompare(b.date));
    return list.map((l) => ({
      date: formatShortDate(l.date),
      avgWeightG: Number(l.avgWeightG || 0),
      event: EVENT_META[l.type]?.label || l.type,
    }));
  }, [logs, growthPondId]);

  const filteredLogs = useMemo(() => {
    const q = search.toLowerCase();
    return [...logs]
      .filter((l) => typeFilter === 'all' || l.type === typeFilter)
      .filter(
        (l) => pondFilter === 'all' || l.pondId === pondFilter || l.toPondId === pondFilter
      )
      .filter((l) => {
        if (!q) return true;
        const p1 = state.ponds.find((p) => p.id === l.pondId);
        const p2 = state.ponds.find((p) => p.id === l.toPondId);
        return (
          (l.species || '').toLowerCase().includes(q) ||
          (l.note || '').toLowerCase().includes(q) ||
          (l.recordedBy || '').toLowerCase().includes(q) ||
          (l.buyer || '').toLowerCase().includes(q) ||
          (l.sourceBatch || '').toLowerCase().includes(q) ||
          (p1?.name || '').toLowerCase().includes(q) ||
          (p2?.name || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [logs, typeFilter, pondFilter, search, state.ponds]);

  const selectedPond = state.ponds.find((p) => p.id === form.pondId);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.pondId) {
      notify('Please select a pond', 'error');
      return;
    }

    const count = Math.max(0, Number(form.count) || 0);
    const avgWeightG = Math.max(0, Number(form.avgWeightG) || 0);

    if (eventType === 'transfer') {
      if (!form.toPondId || form.toPondId === form.pondId) {
        notify('Select a different destination pond', 'error');
        return;
      }
      if (count <= 0) {
        notify('Enter a valid transfer headcount', 'error');
        return;
      }
      if (selectedPond && count > selectedPond.fishCount) {
        notify(
          `Only ${formatNumber(selectedPond.fishCount)} fish available in ${selectedPond.code}`,
          'error'
        );
        return;
      }
    }

    if (eventType === 'stocking' && count <= 0) {
      notify('Enter a valid stocking count', 'error');
      return;
    }

    if (eventType === 'harvest') {
      if (count <= 0) {
        notify('Enter harvested fish count', 'error');
        return;
      }
      if (selectedPond && count > selectedPond.fishCount) {
        notify(
          `Only ${formatNumber(selectedPond.fishCount)} fish available in ${selectedPond.code}`,
          'error'
        );
        return;
      }
    }

    const calcWeightKg = Math.round(
      eventType === 'growth'
        ? (Math.max(0, (selectedPond?.fishCount || 0) - (Number(form.mortalityCount) || 0)) *
            avgWeightG) /
            1000
        : (count * avgWeightG) / 1000
    );

    const payload = {
      id: generateId('pl'),
      type: eventType,
      date: form.date,
      pondId: form.pondId,
      species: form.species || selectedPond?.species || SPECIES_OPTIONS[0],
      count:
        eventType === 'growth'
          ? Math.max(0, (selectedPond?.fishCount || 0) - (Number(form.mortalityCount) || 0))
          : count,
      avgWeightG,
      weightKg: calcWeightKg,
      recordedBy: form.recordedBy.trim() || state.settings.manager,
      note: form.note.trim(),
    };

    if (eventType === 'stocking') {
      payload.sourceBatch = form.sourceBatch.trim() || 'Hatchery Delivery';
    } else if (eventType === 'growth') {
      payload.mortalityCount = Math.max(0, Number(form.mortalityCount) || 0);
      payload.survivalRate = Number(form.survivalRate) || selectedPond?.survivalRate || 0;
    } else if (eventType === 'transfer') {
      payload.toPondId = form.toPondId;
    } else if (eventType === 'harvest') {
      payload.pricePerKg = Number(form.pricePerKg) || 0;
      payload.revenue = Math.round(calcWeightKg * payload.pricePerKg);
      payload.buyer = form.buyer.trim() || 'Direct Buyer';
      payload.grade = form.grade;
    }

    dispatch({ type: 'RECORD_POPULATION_EVENT', payload });
    notify(
      eventType === 'stocking'
        ? `Stocked ${formatNumber(count)} fish into ${selectedPond?.code}`
        : eventType === 'growth'
          ? `Growth sample logged for ${selectedPond?.code} (${avgWeightG} g avg)`
          : eventType === 'transfer'
            ? `Transferred ${formatNumber(count)} fish from ${selectedPond?.code}`
            : `Harvest recorded (${formatWeight(calcWeightKg)}) & synced to Harvests`
    );
    setModalOpen(false);
  };

  const handleExport = () => {
    const rows = filteredLogs.map((l) => ({
      Date: l.date,
      Type: EVENT_META[l.type]?.label || l.type,
      SourcePond: state.ponds.find((p) => p.id === l.pondId)?.name || l.pondId,
      DestinationPond: l.toPondId
        ? state.ponds.find((p) => p.id === l.toPondId)?.name || l.toPondId
        : '',
      Species: l.species,
      FishCount: l.count,
      AvgWeight_g: l.avgWeightG,
      Weight_kg: l.weightKg,
      RecordedBy: l.recordedBy,
      Note: l.note || '',
    }));
    exportToCSV('fish-population-tracking.csv', rows);
    notify('Exported population tracking CSV', 'info');
  };

  const tooltipStyle = {
    backgroundColor: isDark ? '#082032' : '#ffffff',
    borderColor: isDark ? '#1e3a4d' : '#b9e5fc',
    borderRadius: '12px',
    fontSize: '12px',
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner with 4 Lifecycle Actions */}
      <div className="relative overflow-hidden rounded-3xl bg-hero-gradient text-white p-6 sm:p-7 shadow-soft">
        <div className="pointer-events-none absolute -top-24 -right-12 w-72 h-72 rounded-full bg-mint-300/20 blur-3xl" />
        <div className="relative flex flex-col xl:flex-row xl:items-center justify-between gap-5">
          <div className="space-y-2 max-w-xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-white/15 text-mint-200 border border-white/20">
              <Fish className="w-3.5 h-3.5" /> Lifecycle Ledger
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Fish Population Tracking
            </h2>
            <p className="text-sm text-sky-100/90">
              Track every fish from initial <strong>stocking</strong> through{' '}
              <strong>growth sampling</strong>, <strong>pond transfers</strong>, and{' '}
              <strong>harvests</strong> — live pond populations update automatically.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => openModal('stocking')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-mint-400 hover:bg-mint-300 text-ocean-950 font-bold text-xs shadow-mint transition-all"
            >
              <Plus className="w-3.5 h-3.5" /> Stock Fish
            </button>
            <button
              onClick={() => openModal('growth')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs border border-white/25 transition-all"
            >
              <TrendingUp className="w-3.5 h-3.5" /> Log Growth
            </button>
            <button
              onClick={() => openModal('transfer')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs border border-white/25 transition-all"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" /> Transfer
            </button>
            <button
              onClick={() => openModal('harvest')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs border border-white/25 transition-all"
            >
              <Scale className="w-3.5 h-3.5" /> Harvest
            </button>
          </div>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Live Population"
          value={formatNumber(kpis.livePop)}
          subtitle={`Across ${state.ponds.filter((p) => p.fishCount > 0).length} stocked ponds`}
          icon={Fish}
          tone="aqua"
        />
        <StatCard
          title="Total Stocked"
          value={formatNumber(kpis.totalStocked)}
          subtitle={`${logs.filter((l) => l.type === 'stocking').length} stocking events`}
          icon={Plus}
          tone="emerald"
        />
        <StatCard
          title="Transferred"
          value={formatNumber(kpis.totalTransferred)}
          subtitle={`${logs.filter((l) => l.type === 'transfer').length} pond transfers`}
          icon={ArrowLeftRight}
          tone="indigo"
        />
        <StatCard
          title="Harvested"
          value={formatNumber(kpis.totalHarvested)}
          subtitle={`${formatWeight(kpis.totalHarvestWeightKg)} total weight`}
          icon={Scale}
          tone="amber"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <Card>
          <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
            <div>
              <h3 className="text-base font-extrabold text-ocean-950 dark:text-white">
                Average Weight Growth Curve (g)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Stocking & sampling progression by pond
              </p>
            </div>
            <select
              className={`${selectClass} w-auto py-1.5 text-xs font-semibold`}
              value={growthPondId}
              onChange={(e) => setGrowthPondId(e.target.value)}
            >
              {state.ponds.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.species}
                </option>
              ))}
            </select>
          </div>
          <div className="h-60">
            {growthSeries.length < 2 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Log at least 2 stocking or growth records for this pond to render its growth curve.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={growthSeries} margin={{ top: 8, right: 16, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="growthGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22c567" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#027bbd" stopOpacity={0.04} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e3a4d' : '#dff2fe'} />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} unit="g" />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(v, _n, item) => [`${v} g (${item.payload.event})`, 'Avg Weight']}
                  />
                  <Area
                    type="monotone"
                    dataKey="avgWeightG"
                    stroke="#027bbd"
                    strokeWidth={3}
                    fill="url(#growthGrad)"
                    activeDot={{ r: 5, fill: '#22c567' }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card>
          <div className="mb-4">
            <h3 className="text-base font-extrabold text-ocean-950 dark:text-white">
              Live Fish Population by Pond
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Current headcount updated automatically after every event
            </p>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pondPopChart} margin={{ top: 8, right: 16, left: -4, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={isDark ? '#1e3a4d' : '#dff2fe'}
                  vertical={false}
                />
                <XAxis dataKey="code" tick={{ fontSize: 12, fontWeight: 600 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v, _n, item) => [
                    `${formatNumber(v)} fish (${item.payload.species})`,
                    'Population',
                  ]}
                />
                <Bar dataKey="count" fill="#027bbd" radius={[10, 10, 0, 0]} maxBarSize={52} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Population Activity Ledger */}
      <Card padding="p-0" className="overflow-hidden">
        <div className="px-5 py-4 border-b border-sky-100 dark:border-slate-800 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="inline-flex flex-wrap rounded-2xl border border-sky-200/80 dark:border-slate-700 p-1 bg-ocean-50/70 dark:bg-navy-800">
              {[
                { id: 'all', label: 'All Events' },
                { id: 'stocking', label: 'Stocking' },
                { id: 'growth', label: 'Growth' },
                { id: 'transfer', label: 'Transfers' },
                { id: 'harvest', label: 'Harvests' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setTypeFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    typeFilter === tab.id
                      ? 'bg-white dark:bg-navy-900 text-ocean-700 dark:text-mint-300 shadow-sm'
                      : 'text-slate-500 hover:text-ocean-700'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search species, batch, note..."
                className="w-full sm:w-52"
              />
              <select
                className={`${selectClass} w-auto py-2 text-xs`}
                value={pondFilter}
                onChange={(e) => setPondFilter(e.target.value)}
              >
                <option value="all">All Ponds</option>
                {state.ponds.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code}
                  </option>
                ))}
              </select>
              <Button variant="secondary" size="sm" onClick={handleExport}>
                <Download className="w-3.5 h-3.5" /> CSV
              </Button>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-ocean-50/70 dark:bg-navy-800/70">
              <tr className="text-left text-[11px] uppercase tracking-wider text-ocean-800/80 dark:text-slate-400">
                <th className="py-3 px-4 font-bold">Date</th>
                <th className="py-3 px-3 font-bold">Event</th>
                <th className="py-3 px-3 font-bold">Pond / Route</th>
                <th className="py-3 px-3 font-bold">Species</th>
                <th className="py-3 px-3 font-bold">Headcount</th>
                <th className="py-3 px-3 font-bold">Avg Wt / Biomass</th>
                <th className="py-3 px-3 font-bold">Details</th>
                <th className="py-3 px-4 font-bold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-50 dark:divide-slate-800">
              {filteredLogs.map((log) => {
                const meta = EVENT_META[log.type] || EVENT_META.growth;
                const p1 = state.ponds.find((p) => p.id === log.pondId);
                const p2 = state.ponds.find((p) => p.id === log.toPondId);
                return (
                  <tr key={log.id} className="hover:bg-ocean-50/40 dark:hover:bg-navy-800/40">
                    <td className="py-3 px-4 whitespace-nowrap tabular-nums font-medium">
                      {formatDate(log.date)}
                    </td>
                    <td className="py-3 px-3">
                      <Badge variant={meta.variant} dot>
                        {meta.label}
                      </Badge>
                    </td>
                    <td className="py-3 px-3 font-bold whitespace-nowrap">
                      {log.type === 'transfer' ? (
                        <span className="inline-flex items-center gap-1.5 text-ocean-800 dark:text-sky-200">
                          {p1?.code || '—'}
                          <ArrowRight className="w-3.5 h-3.5 text-mint-600" />
                          {p2?.code || '—'}
                        </span>
                      ) : (
                        p1?.code || '—'
                      )}
                    </td>
                    <td className="py-3 px-3">{log.species}</td>
                    <td className="py-3 px-3 tabular-nums font-bold">
                      {log.type === 'stocking' && (
                        <span className="text-mint-700 dark:text-mint-300">
                          +{formatNumber(log.count)}
                        </span>
                      )}
                      {log.type === 'harvest' && (
                        <span className="text-ocean-700 dark:text-sky-300">
                          −{formatNumber(log.count)}
                        </span>
                      )}
                      {log.type === 'transfer' && formatNumber(log.count)}
                      {log.type === 'growth' && (
                        <span>
                          {formatNumber(log.count)}
                          {log.mortalityCount > 0 && (
                            <span className="text-[11px] font-semibold text-rose-500 ml-1">
                              (−{log.mortalityCount})
                            </span>
                          )}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 tabular-nums whitespace-nowrap">
                      <span className="font-semibold">{log.avgWeightG} g</span>
                      <span className="text-xs text-slate-400 ml-1.5">
                        ({formatWeight(log.weightKg)})
                      </span>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-500 max-w-xs truncate">
                      {log.type === 'stocking' && log.sourceBatch
                        ? `${log.sourceBatch} · `
                        : ''}
                      {log.type === 'growth' && log.survivalRate
                        ? `Survival ${log.survivalRate}% · `
                        : ''}
                      {log.type === 'harvest' && log.revenue
                        ? `${formatCurrency(log.revenue, state.settings.currency)} · `
                        : ''}
                      {log.note || log.recordedBy}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="hover:text-rose-600"
                        onClick={() => setDeleteTarget(log)}
                        title="Delete log entry"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Unified Record Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={`Record ${EVENT_META[eventType].label}`}
        subtitle="Pond population counts and estimated biomass recalculate automatically on save."
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Type Switcher */}
          <div className="grid grid-cols-4 gap-1.5 p-1 rounded-2xl bg-ocean-50 dark:bg-navy-800 border border-sky-100 dark:border-slate-700">
            {Object.entries(EVENT_META).map(([key, meta]) => (
              <button
                key={key}
                type="button"
                onClick={() => setEventType(key)}
                className={`py-2 rounded-xl text-xs font-bold transition-all ${
                  eventType === key
                    ? 'bg-white dark:bg-navy-900 text-ocean-700 dark:text-mint-300 shadow-sm'
                    : 'text-slate-500 hover:text-ocean-700'
                }`}
              >
                {meta.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label={eventType === 'transfer' ? 'Source Pond' : 'Pond / Tank'}>
              <select
                className={selectClass}
                value={form.pondId}
                onChange={(e) => {
                  const p = state.ponds.find((x) => x.id === e.target.value);
                  setForm({
                    ...form,
                    pondId: e.target.value,
                    species: p?.species || form.species,
                    survivalRate: p?.survivalRate || form.survivalRate,
                  });
                }}
              >
                {state.ponds.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name} ({formatNumber(p.fishCount)} fish)
                  </option>
                ))}
              </select>
            </FormField>

            {eventType === 'transfer' ? (
              <FormField label="Destination Pond">
                <select
                  className={selectClass}
                  value={form.toPondId}
                  onChange={(e) => setForm({ ...form, toPondId: e.target.value })}
                >
                  {state.ponds
                    .filter((p) => p.id !== form.pondId)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} — {p.name} ({formatNumber(p.fishCount)} fish)
                      </option>
                    ))}
                </select>
              </FormField>
            ) : (
              <FormField label="Date">
                <input
                  type="date"
                  className={inputClass}
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  required
                />
              </FormField>
            )}
          </div>

          {eventType === 'transfer' && (
            <FormField label="Transfer Date">
              <input
                type="date"
                className={inputClass}
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                required
              />
            </FormField>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {eventType !== 'growth' ? (
              <FormField
                label={
                  eventType === 'stocking'
                    ? 'Fish Count Added'
                    : eventType === 'transfer'
                      ? 'Fish Count to Transfer'
                      : 'Fish Count Harvested'
                }
                hint={
                  selectedPond && eventType !== 'stocking'
                    ? `Available: ${formatNumber(selectedPond.fishCount)}`
                    : ''
                }
              >
                <input
                  type="number"
                  min="1"
                  className={inputClass}
                  value={form.count}
                  onChange={(e) => setForm({ ...form, count: e.target.value })}
                  required
                />
              </FormField>
            ) : (
              <FormField label="Mortality Observed">
                <input
                  type="number"
                  min="0"
                  className={inputClass}
                  value={form.mortalityCount}
                  onChange={(e) => setForm({ ...form, mortalityCount: e.target.value })}
                />
              </FormField>
            )}

            <FormField label="Avg Weight (g)">
              <input
                type="number"
                step="0.5"
                min="0.1"
                className={inputClass}
                value={form.avgWeightG}
                onChange={(e) => setForm({ ...form, avgWeightG: e.target.value })}
                required
              />
            </FormField>

            {eventType === 'growth' ? (
              <FormField label="Survival Rate (%)">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  className={inputClass}
                  value={form.survivalRate}
                  onChange={(e) => setForm({ ...form, survivalRate: e.target.value })}
                />
              </FormField>
            ) : (
              <FormField label="Species">
                <select
                  className={selectClass}
                  value={form.species}
                  onChange={(e) => setForm({ ...form, species: e.target.value })}
                >
                  {SPECIES_OPTIONS.map((sp) => (
                    <option key={sp} value={sp}>
                      {sp}
                    </option>
                  ))}
                </select>
              </FormField>
            )}
          </div>

          {eventType === 'stocking' && (
            <FormField label="Hatchery / Source Batch">
              <input
                className={inputClass}
                value={form.sourceBatch}
                onChange={(e) => setForm({ ...form, sourceBatch: e.target.value })}
                placeholder="e.g., BioFry Hatchery Lot #45"
              />
            </FormField>
          )}

          {eventType === 'harvest' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <FormField label={`Price / kg (${state.settings.currency})`}>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  className={inputClass}
                  value={form.pricePerKg}
                  onChange={(e) => setForm({ ...form, pricePerKg: e.target.value })}
                />
              </FormField>
              <FormField label="Grade">
                <select
                  className={selectClass}
                  value={form.grade}
                  onChange={(e) => setForm({ ...form, grade: e.target.value })}
                >
                  <option>Premium</option>
                  <option>A</option>
                  <option>B</option>
                </select>
              </FormField>
              <FormField label="Buyer">
                <input
                  className={inputClass}
                  value={form.buyer}
                  onChange={(e) => setForm({ ...form, buyer: e.target.value })}
                  placeholder="Harbor Fresh Markets"
                />
              </FormField>
            </div>
          )}

          {/* Live Calculated Preview */}
          <div className="p-3 rounded-2xl bg-gradient-to-r from-ocean-50 to-mint-50 dark:from-ocean-950/60 dark:to-mint-900/30 border border-mint-200/70 dark:border-ocean-800 flex items-center justify-between text-xs">
            <span className="font-semibold text-ocean-900 dark:text-sky-200">
              Estimated weight impact:
            </span>
            <span className="font-extrabold text-ocean-950 dark:text-white tabular-nums">
              {formatWeight(
                eventType === 'growth'
                  ? (Math.max(
                      0,
                      (selectedPond?.fishCount || 0) - (Number(form.mortalityCount) || 0)
                    ) *
                      (Number(form.avgWeightG) || 0)) /
                      1000
                  : ((Number(form.count) || 0) * (Number(form.avgWeightG) || 0)) / 1000
              )}
              {eventType === 'harvest' && (
                <span className="text-mint-700 dark:text-mint-300 ml-2">
                  (
                  {formatCurrency(
                    (((Number(form.count) || 0) * (Number(form.avgWeightG) || 0)) / 1000) *
                      (Number(form.pricePerKg) || 0),
                    state.settings.currency
                  )}
                  )
                </span>
              )}
            </span>
          </div>

          <FormField label="Notes">
            <input
              className={inputClass}
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              placeholder="Optional observation or batch details..."
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save {EVENT_META[eventType].label}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete population log?"
        message="This removes the log entry from history. Pond live headcounts are not reversed automatically."
        confirmText="Delete Entry"
        onConfirm={() => {
          dispatch({ type: 'DELETE_POPULATION_LOG', payload: deleteTarget.id });
          notify('Deleted population log entry', 'info');
        }}
      />
    </div>
  );
}
