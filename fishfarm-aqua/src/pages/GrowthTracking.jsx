import { useMemo, useState } from 'react';
import {
  Activity,
  Download,
  Plus,
  Ruler,
  Scale,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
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
import { StatCard } from '../components/ui/StatCard';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { FormField, inputClass, selectClass } from '../components/ui/FormField';
import {
  exportToCSV,
  formatDate,
  formatShortDate,
  formatWeight,
  generateId,
} from '../utils/formatters';

function calcConditionFactor(weightG, lengthCm) {
  if (!weightG || !lengthCm || lengthCm <= 0) return 0;
  return Number(((100 * weightG) / (lengthCm ** 3)).toFixed(2));
}

function daysBetween(d1, d2) {
  const diff = (new Date(d2).getTime() - new Date(d1).getTime()) / 86400000;
  return Math.max(1, Math.round(diff));
}

export function GrowthTracking() {
  const { state, dispatch, notify } = useFarm();
  const isDark = state.settings.theme === 'dark';
  const allSamples = state.growthSamples || [];

  const [selectedPondId, setSelectedPondId] = useState(
    state.ponds.find((p) => p.id === 'pond-1')?.id || state.ponds[0]?.id || 'all'
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [form, setForm] = useState({
    pondId: selectedPondId !== 'all' ? selectedPondId : state.ponds[0]?.id || '',
    date: new Date().toISOString().slice(0, 10),
    sampleSize: 50,
    avgWeightG: 500,
    avgLengthCm: 27.5,
    minLengthCm: 25.0,
    maxLengthCm: 29.8,
    recordedBy: state.settings.manager,
    note: '',
  });

  // Enrich chronological records per pond with weight gain, DWG, SGR & Condition Factor (K)
  const enrichedAll = useMemo(() => {
    const byPond = {};
    allSamples.forEach((s) => {
      if (!byPond[s.pondId]) byPond[s.pondId] = [];
      byPond[s.pondId].push(s);
    });

    const out = [];
    Object.values(byPond).forEach((list) => {
      const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date));
      sorted.forEach((s, idx) => {
        const prev = idx > 0 ? sorted[idx - 1] : null;
        const dDays = prev ? daysBetween(prev.date, s.date) : 0;
        const weightGainG = prev ? Number((s.avgWeightG - prev.avgWeightG).toFixed(1)) : 0;
        const lengthGainCm = prev ? Number((s.avgLengthCm - prev.avgLengthCm).toFixed(1)) : 0;
        const dwg = prev && dDays > 0 ? Number((weightGainG / dDays).toFixed(2)) : 0;
        const sgr =
          prev && prev.avgWeightG > 0 && s.avgWeightG > 0 && dDays > 0
            ? Number((((Math.log(s.avgWeightG) - Math.log(prev.avgWeightG)) / dDays) * 100).toFixed(2))
            : 0;
        const conditionK = calcConditionFactor(s.avgWeightG, s.avgLengthCm);
        out.push({
          ...s,
          weightGainG,
          lengthGainCm,
          dwg,
          sgr,
          conditionK,
          daysElapsed: dDays,
        });
      });
    });

    return out.sort((a, b) => b.date.localeCompare(a.date));
  }, [allSamples]);

  const pondFiltered = useMemo(() => {
    const list =
      selectedPondId === 'all'
        ? enrichedAll
        : enrichedAll.filter((s) => s.pondId === selectedPondId);
    return list;
  }, [enrichedAll, selectedPondId]);

  const chartSeries = useMemo(() => {
    const source =
      selectedPondId === 'all'
        ? enrichedAll.filter((s) => s.pondId === (state.ponds[0]?.id || 'pond-1'))
        : pondFiltered;
    return [...source]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((s) => ({
        date: formatShortDate(s.date),
        avgWeightG: s.avgWeightG,
        avgLengthCm: s.avgLengthCm,
        minLengthCm: s.minLengthCm,
        maxLengthCm: s.maxLengthCm,
        dwg: s.dwg,
        k: s.conditionK,
      }));
  }, [enrichedAll, pondFiltered, selectedPondId, state.ponds]);

  const latest = pondFiltered[0] || null;
  const activePond = state.ponds.find((p) => p.id === (selectedPondId === 'all' ? state.ponds[0]?.id : selectedPondId));
  const projected30dG = latest ? Math.max(latest.avgWeightG, Math.round(latest.avgWeightG + Math.max(0, latest.dwg) * 30)) : 0;

  const openModal = () => {
    const targetPond = state.ponds.find((p) => p.id === (selectedPondId !== 'all' ? selectedPondId : state.ponds[0]?.id));
    const latestForPond = enrichedAll.find((s) => s.pondId === targetPond?.id);
    setForm({
      pondId: targetPond?.id || '',
      date: new Date().toISOString().slice(0, 10),
      sampleSize: 50,
      avgWeightG: latestForPond ? Number((latestForPond.avgWeightG + Math.max(5, latestForPond.dwg * 14)).toFixed(1)) : targetPond?.avgWeightG || 100,
      avgLengthCm: latestForPond ? Number((latestForPond.avgLengthCm + 1.2).toFixed(1)) : 16.0,
      minLengthCm: latestForPond ? Number((latestForPond.minLengthCm + 1.1).toFixed(1)) : 14.5,
      maxLengthCm: latestForPond ? Number((latestForPond.maxLengthCm + 1.3).toFixed(1)) : 17.5,
      recordedBy: state.settings.manager,
      note: '',
    });
    setModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.pondId) {
      notify('Please select a pond', 'error');
      return;
    }
    const newSample = {
      id: generateId('gs'),
      pondId: form.pondId,
      date: form.date,
      sampleSize: Math.max(1, Number(form.sampleSize) || 1),
      avgWeightG: Number(form.avgWeightG) || 0,
      avgLengthCm: Number(form.avgLengthCm) || 0,
      minLengthCm: Number(form.minLengthCm) || 0,
      maxLengthCm: Number(form.maxLengthCm) || 0,
      recordedBy: form.recordedBy.trim() || state.settings.manager,
      note: form.note.trim(),
    };
    dispatch({ type: 'ADD_GROWTH_SAMPLE', payload: newSample });
    const pond = state.ponds.find((p) => p.id === form.pondId);
    notify(`Logged growth sample for ${pond?.code || 'pond'} (${newSample.avgWeightG} g · ${newSample.avgLengthCm} cm)`);
    setModalOpen(false);
  };

  const handleExport = () => {
    const rows = pondFiltered.map((s) => ({
      Date: s.date,
      Pond: state.ponds.find((p) => p.id === s.pondId)?.name || s.pondId,
      SampleSize: s.sampleSize,
      AvgWeight_g: s.avgWeightG,
      WeightGain_g: s.weightGainG,
      DWG_g_per_day: s.dwg,
      SGR_pct_per_day: s.sgr,
      AvgLength_cm: s.avgLengthCm,
      MinLength_cm: s.minLengthCm,
      MaxLength_cm: s.maxLengthCm,
      ConditionFactor_K: s.conditionK,
      RecordedBy: s.recordedBy,
      Note: s.note || '',
    }));
    exportToCSV('fish-growth-weight-size-records.csv', rows);
    notify('Exported growth sampling CSV', 'info');
  };

  const tooltipStyle = {
    backgroundColor: isDark ? '#082032' : '#ffffff',
    borderColor: isDark ? '#1e3a4d' : '#b9e5fc',
    borderRadius: '12px',
    fontSize: '12px',
  };

  const formPond = state.ponds.find((p) => p.id === form.pondId);
  const previewK = calcConditionFactor(Number(form.avgWeightG), Number(form.avgLengthCm));
  const previewBiomassKg = formPond ? Math.round(((formPond.fishCount || 0) * (Number(form.avgWeightG) || 0)) / 1000) : 0;

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-hero-gradient text-white p-6 sm:p-7 shadow-soft">
        <div className="pointer-events-none absolute -top-24 -right-12 w-72 h-72 rounded-full bg-mint-300/20 blur-3xl" />
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-white/15 text-mint-200 border border-white/20">
              <TrendingUp className="w-3.5 h-3.5" /> Biometric Sampling
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Fish Growth Tracking
            </h2>
            <p className="text-sm text-sky-100/90">
              Record regular <strong>weight (g)</strong> and <strong>size / length (cm)</strong>{' '}
              samples to monitor daily gain, condition factor (K), and 30-day growth projections.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <select
              className="px-3.5 py-2.5 rounded-xl text-xs font-bold bg-white/15 text-white border border-white/25 backdrop-blur-sm focus:outline-none"
              value={selectedPondId}
              onChange={(e) => setSelectedPondId(e.target.value)}
            >
              <option value="all" className="text-ocean-950">All Ponds (Table)</option>
              {state.ponds.map((p) => (
                <option key={p.id} value={p.id} className="text-ocean-950">
                  {p.code} — {p.species}
                </option>
              ))}
            </select>
            <button
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs border border-white/25 transition-all"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
            <button
              onClick={openModal}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-mint-400 hover:bg-mint-300 text-ocean-950 font-bold text-xs shadow-mint transition-all"
            >
              <Plus className="w-4 h-4" /> Log Weight &amp; Size
            </button>
          </div>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Latest Avg Weight"
          value={latest ? `${latest.avgWeightG} g` : '—'}
          trend={latest && latest.weightGainG > 0 ? `+${latest.weightGainG} g` : undefined}
          trendUp
          subtitle={projected30dG > 0 ? `Est. ${projected30dG} g in 30d` : 'No sample yet'}
          icon={Scale}
          tone="aqua"
        />
        <StatCard
          title="Latest Avg Size"
          value={latest ? `${latest.avgLengthCm} cm` : '—'}
          trend={latest && latest.lengthGainCm > 0 ? `+${latest.lengthGainCm} cm` : undefined}
          trendUp
          subtitle={
            latest ? `Range ${latest.minLengthCm}–${latest.maxLengthCm} cm` : 'Length range'
          }
          icon={Ruler}
          tone="indigo"
        />
        <StatCard
          title="Daily Weight Gain"
          value={latest ? `${latest.dwg} g/day` : '—'}
          trend={latest && latest.sgr > 0 ? `SGR ${latest.sgr}%/d` : undefined}
          trendUp
          subtitle={latest?.daysElapsed ? `Over ${latest.daysElapsed} days` : 'Baseline'}
          icon={TrendingUp}
          tone="emerald"
        />
        <StatCard
          title="Condition Factor (K)"
          value={latest ? `${latest.conditionK}` : '—'}
          trend={latest && latest.conditionK >= 1.2 ? 'Robust' : 'Lean'}
          trendUp={latest ? latest.conditionK >= 1.2 : true}
          subtitle="Weight–length health index"
          icon={Activity}
          tone="emerald"
        />
      </div>

      {/* Dual Growth Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <Card>
          <h3 className="text-base font-extrabold text-ocean-950 dark:text-white mb-0.5">
            Average Weight Progression (g)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            {activePond ? `${activePond.code} — ${activePond.species}` : 'Selected pond'} weight
            trajectory across sampling dates
          </p>
          <div className="h-64">
            {chartSeries.length < 2 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Log at least 2 growth samples for this pond to view its weight curve.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartSeries} margin={{ top: 8, right: 16, left: -8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="weightAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#027bbd" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#22c567" stopOpacity={0.04} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e3a4d' : '#dff2fe'} />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} unit="g" />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${v} g`, 'Avg Weight']} />
                  <Area
                    type="monotone"
                    dataKey="avgWeightG"
                    stroke="#027bbd"
                    strokeWidth={3}
                    fill="url(#weightAreaGrad)"
                    activeDot={{ r: 5, fill: '#22c567' }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card>
          <h3 className="text-base font-extrabold text-ocean-950 dark:text-white mb-0.5">
            Fish Size / Length Progression (cm)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Average body length with measured minimum and maximum spread
          </p>
          <div className="h-64">
            {chartSeries.length < 2 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Log at least 2 growth samples for this pond to view its size curve.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartSeries} margin={{ top: 8, right: 16, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e3a4d' : '#dff2fe'} />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} unit="cm" />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line type="monotone" dataKey="maxLengthCm" name="Max Size (cm)" stroke="#22c567" strokeWidth={1.8} strokeDasharray="4 3" dot={false} />
                  <Line type="monotone" dataKey="avgLengthCm" name="Avg Size (cm)" stroke="#027bbd" strokeWidth={3} dot={{ r: 3.5 }} />
                  <Line type="monotone" dataKey="minLengthCm" name="Min Size (cm)" stroke="#35b7f1" strokeWidth={1.8} strokeDasharray="4 3" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>

      {/* Regular Weight & Size Records Table */}
      <Card padding="p-0" className="overflow-hidden">
        <div className="px-5 py-4 border-b border-sky-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-ocean-950 dark:text-white">
              Weight &amp; Size Sampling Records ({pondFiltered.length})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Logging a new sample automatically updates that pond's average weight and biomass
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-ocean-50/70 dark:bg-navy-800/70">
              <tr className="text-left text-[11px] uppercase tracking-wider text-ocean-800/80 dark:text-slate-400">
                <th className="py-3 px-4 font-bold">Date</th>
                <th className="py-3 px-3 font-bold">Pond</th>
                <th className="py-3 px-3 font-bold">Sample n</th>
                <th className="py-3 px-3 font-bold">Avg Weight</th>
                <th className="py-3 px-3 font-bold">Gain / DWG</th>
                <th className="py-3 px-3 font-bold">Avg Size</th>
                <th className="py-3 px-3 font-bold">Range (cm)</th>
                <th className="py-3 px-3 font-bold">K Factor</th>
                <th className="py-3 px-3 font-bold">Note</th>
                <th className="py-3 px-4 font-bold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-50 dark:divide-slate-800">
              {pondFiltered.map((s) => {
                const pond = state.ponds.find((p) => p.id === s.pondId);
                return (
                  <tr key={s.id} className="hover:bg-ocean-50/40 dark:hover:bg-navy-800/40">
                    <td className="py-3 px-4 whitespace-nowrap tabular-nums font-semibold">
                      {formatDate(s.date)}
                    </td>
                    <td className="py-3 px-3 font-bold">{pond?.code || '—'}</td>
                    <td className="py-3 px-3 tabular-nums">{s.sampleSize}</td>
                    <td className="py-3 px-3 tabular-nums font-extrabold text-ocean-900 dark:text-white">
                      {s.avgWeightG} g
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {s.daysElapsed > 0 ? (
                        <Badge variant={s.weightGainG >= 0 ? 'optimal' : 'warning'}>
                          {s.weightGainG >= 0 ? '+' : ''}
                          {s.weightGainG} g · {s.dwg}/d
                        </Badge>
                      ) : (
                        <span className="text-xs text-slate-400">Baseline</span>
                      )}
                    </td>
                    <td className="py-3 px-3 tabular-nums font-bold">{s.avgLengthCm} cm</td>
                    <td className="py-3 px-3 tabular-nums text-xs text-slate-500">
                      {s.minLengthCm}–{s.maxLengthCm}
                    </td>
                    <td className="py-3 px-3 tabular-nums font-semibold text-mint-700 dark:text-mint-300">
                      {s.conditionK}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-500 max-w-[180px] truncate">
                      {s.note || s.recordedBy}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="hover:text-rose-600"
                        onClick={() => setDeleteTarget(s)}
                        title="Delete sample"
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

      {/* Log Weight & Size Sample Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Log Weight & Size Sample"
        subtitle="Automatically updates the selected pond's average fish weight and estimated biomass."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Pond / Tank">
              <select
                className={selectClass}
                value={form.pondId}
                onChange={(e) => setForm({ ...form, pondId: e.target.value })}
              >
                {state.ponds.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name} ({p.species})
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Sampling Date">
              <input
                type="date"
                className={inputClass}
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                required
              />
            </FormField>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <FormField label="Avg Weight (g) *">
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
            <FormField label="Avg Length (cm) *">
              <input
                type="number"
                step="0.1"
                min="0.5"
                className={inputClass}
                value={form.avgLengthCm}
                onChange={(e) => setForm({ ...form, avgLengthCm: e.target.value })}
                required
              />
            </FormField>
            <FormField label="Sample Size (fish)">
              <input
                type="number"
                min="1"
                className={inputClass}
                value={form.sampleSize}
                onChange={(e) => setForm({ ...form, sampleSize: e.target.value })}
                required
              />
            </FormField>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <FormField label="Min Length (cm)">
              <input
                type="number"
                step="0.1"
                min="0"
                className={inputClass}
                value={form.minLengthCm}
                onChange={(e) => setForm({ ...form, minLengthCm: e.target.value })}
              />
            </FormField>
            <FormField label="Max Length (cm)">
              <input
                type="number"
                step="0.1"
                min="0"
                className={inputClass}
                value={form.maxLengthCm}
                onChange={(e) => setForm({ ...form, maxLengthCm: e.target.value })}
              />
            </FormField>
          </div>

          {/* Live Calculated Preview */}
          <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-gradient-to-r from-ocean-50 to-mint-50 dark:from-ocean-950/60 dark:to-mint-900/30 border border-mint-200/70 dark:border-ocean-800 text-xs">
            <div>
              <p className="text-[10px] font-bold uppercase text-ocean-700/70 dark:text-sky-300">
                Condition Factor (K)
              </p>
              <p className="text-base font-extrabold text-ocean-950 dark:text-white tabular-nums">
                {previewK}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase text-ocean-700/70 dark:text-sky-300">
                Updated Pond Biomass
              </p>
              <p className="text-base font-extrabold text-mint-700 dark:text-mint-300 tabular-nums">
                {formatWeight(previewBiomassKg)}
              </p>
            </div>
          </div>

          <FormField label="Sampling Note">
            <input
              className={inputClass}
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              placeholder="e.g., Uniform growth across net sample, healthy sheen"
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Sample</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete growth sample?"
        message={`Remove the ${deleteTarget?.avgWeightG} g / ${deleteTarget?.avgLengthCm} cm record from ${deleteTarget?.date}?`}
        confirmText="Delete"
        onConfirm={() => {
          dispatch({ type: 'DELETE_GROWTH_SAMPLE', payload: deleteTarget.id });
          notify('Deleted growth sample', 'info');
        }}
      />
    </div>
  );
}
