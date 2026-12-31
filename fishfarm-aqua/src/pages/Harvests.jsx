import { useMemo, useState } from 'react';
import { Download, Plus, Scale, Trash2 } from 'lucide-react';
import {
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
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { FormField, inputClass, selectClass } from '../components/ui/FormField';
import {
  exportToCSV,
  formatCurrency,
  formatDate,
  formatWeight,
  generateId,
} from '../utils/formatters';

export function Harvests() {
  const { state, dispatch, notify } = useFarm();
  const isDark = state.settings.theme === 'dark';
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [form, setForm] = useState({
    pondId: state.ponds[0]?.id || '',
    species: state.ponds[0]?.species || SPECIES_OPTIONS[0],
    date: new Date().toISOString().slice(0, 10),
    weightKg: 800,
    avgWeightG: 500,
    pricePerKg: 5.2,
    buyer: '',
    grade: 'A',
  });

  const totals = useMemo(() => {
    const weight = state.harvests.reduce((s, h) => s + h.weightKg, 0);
    const revenue = state.harvests.reduce((s, h) => s + h.revenue, 0);
    const avgPrice = weight > 0 ? revenue / weight : 0;
    return { weight, revenue, avgPrice };
  }, [state.harvests]);

  const bySpecies = useMemo(() => {
    const map = {};
    state.harvests.forEach((h) => {
      map[h.species] = (map[h.species] || 0) + h.revenue;
    });
    return Object.entries(map).map(([species, revenue]) => ({ species, revenue }));
  }, [state.harvests]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const weightKg = Number(form.weightKg) || 0;
    const pricePerKg = Number(form.pricePerKg) || 0;
    const revenue = Math.round(weightKg * pricePerKg);

    dispatch({
      type: 'ADD_HARVEST',
      payload: {
        id: generateId('hrv'),
        pondId: form.pondId,
        species: form.species,
        date: form.date,
        weightKg,
        avgWeightG: Number(form.avgWeightG) || 0,
        pricePerKg,
        revenue,
        buyer: form.buyer.trim() || 'Direct Buyer',
        grade: form.grade,
      },
    });
    notify(`Logged harvest (${formatWeight(weightKg)}) — ${formatCurrency(revenue, state.settings.currency)}`);
    setModalOpen(false);
  };

  const handleExport = () => {
    const rows = state.harvests.map((h) => ({
      Date: h.date,
      Pond: state.ponds.find((p) => p.id === h.pondId)?.name || h.pondId,
      Species: h.species,
      Weight_kg: h.weightKg,
      AvgWeight_g: h.avgWeightG,
      PricePerKg: h.pricePerKg,
      Revenue: h.revenue,
      Buyer: h.buyer,
      Grade: h.grade,
    }));
    exportToCSV('harvest-records.csv', rows);
    notify('Exported harvest CSV', 'info');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-6 text-sm">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Total Harvested</p>
            <p className="text-xl font-bold tabular-nums">{formatWeight(totals.weight)}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Total Revenue</p>
            <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {formatCurrency(totals.revenue, state.settings.currency)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Avg Price / kg</p>
            <p className="text-xl font-bold tabular-nums">
              {formatCurrency(totals.avgPrice, state.settings.currency)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={handleExport}>
            <Download className="w-4 h-4" /> Export CSV
          </Button>
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" /> Log Harvest
          </Button>
        </div>
      </div>

      {/* Revenue by species chart */}
      <Card>
        <div className="mb-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Scale className="w-4 h-4 text-aqua-600" /> Harvest Revenue by Species
          </h2>
        </div>
        <div className="h-60">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={bySpecies} margin={{ top: 5, right: 16, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e3a4d' : '#e2e8f0'} vertical={false} />
              <XAxis dataKey="species" tick={{ fontSize: 12, fill: isDark ? '#94a3b8' : '#64748b' }} />
              <YAxis tick={{ fontSize: 12, fill: isDark ? '#94a3b8' : '#64748b' }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: isDark ? '#0d1f2d' : '#ffffff',
                  borderColor: isDark ? '#1e3a4d' : '#e2e8f0',
                  borderRadius: '12px',
                  fontSize: '12px',
                }}
                formatter={(v) => [formatCurrency(v, state.settings.currency), 'Revenue']}
              />
              <Bar dataKey="revenue" fill="#027bbd" radius={[10, 10, 0, 0]} maxBarSize={56} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Harvest Table */}
      <Card padding="p-0" className="overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Harvest Records</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-navy-800/70">
              <tr className="text-left text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-semibold">Date</th>
                <th className="py-3 px-3 font-semibold">Pond</th>
                <th className="py-3 px-3 font-semibold">Species</th>
                <th className="py-3 px-3 font-semibold">Weight</th>
                <th className="py-3 px-3 font-semibold">Price/kg</th>
                <th className="py-3 px-3 font-semibold">Revenue</th>
                <th className="py-3 px-3 font-semibold">Buyer</th>
                <th className="py-3 px-3 font-semibold">Grade</th>
                <th className="py-3 px-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {state.harvests.map((h) => {
                const pond = state.ponds.find((p) => p.id === h.pondId);
                return (
                  <tr key={h.id} className="hover:bg-slate-50/70 dark:hover:bg-navy-800/40">
                    <td className="py-3 px-4 whitespace-nowrap tabular-nums">
                      {formatDate(h.date)}
                    </td>
                    <td className="py-3 px-3 font-semibold">{pond?.code || '—'}</td>
                    <td className="py-3 px-3">{h.species}</td>
                    <td className="py-3 px-3 tabular-nums font-medium">{formatWeight(h.weightKg)}</td>
                    <td className="py-3 px-3 tabular-nums">
                      {formatCurrency(h.pricePerKg, state.settings.currency)}
                    </td>
                    <td className="py-3 px-3 tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                      {formatCurrency(h.revenue, state.settings.currency)}
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">{h.buyer}</td>
                    <td className="py-3 px-3">
                      <Badge variant={h.grade === 'Premium' ? 'harvest_ready' : h.grade === 'A' ? 'optimal' : 'neutral'}>
                        {h.grade}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="hover:text-rose-600"
                        onClick={() => setDeleteTarget(h)}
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

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Log New Harvest"
        subtitle="Revenue is automatically calculated from weight × price per kg."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Source Pond">
              <select
                className={selectClass}
                value={form.pondId}
                onChange={(e) => {
                  const pond = state.ponds.find((p) => p.id === e.target.value);
                  setForm({
                    ...form,
                    pondId: e.target.value,
                    species: pond?.species || form.species,
                  });
                }}
              >
                {state.ponds.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
            </FormField>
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
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <FormField label="Harvest Date">
              <input
                type="date"
                className={inputClass}
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                required
              />
            </FormField>
            <FormField label="Weight (kg)">
              <input
                type="number"
                min="1"
                className={inputClass}
                value={form.weightKg}
                onChange={(e) => setForm({ ...form, weightKg: e.target.value })}
                required
              />
            </FormField>
            <FormField label="Avg Fish Wt (g)">
              <input
                type="number"
                min="1"
                className={inputClass}
                value={form.avgWeightG}
                onChange={(e) => setForm({ ...form, avgWeightG: e.target.value })}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField label={`Price / kg (${state.settings.currency})`}>
              <input
                type="number"
                step="0.1"
                min="0"
                className={inputClass}
                value={form.pricePerKg}
                onChange={(e) => setForm({ ...form, pricePerKg: e.target.value })}
                required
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
            <FormField label="Estimated Total">
              <div className="px-3 py-2 text-sm font-bold rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 tabular-nums border border-emerald-200/60 dark:border-emerald-800/50">
                {formatCurrency(
                  (Number(form.weightKg) || 0) * (Number(form.pricePerKg) || 0),
                  state.settings.currency
                )}
              </div>
            </FormField>
          </div>

          <FormField label="Buyer / Distributor">
            <input
              className={inputClass}
              value={form.buyer}
              onChange={(e) => setForm({ ...form, buyer: e.target.value })}
              placeholder="e.g., Harbor Fresh Markets"
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Harvest</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete harvest record?"
        message={`Remove the ${formatWeight(deleteTarget?.weightKg || 0)} harvest record from ${deleteTarget?.date}?`}
        confirmText="Delete"
        onConfirm={() => {
          dispatch({ type: 'DELETE_HARVEST', payload: deleteTarget.id });
          notify('Harvest record deleted', 'info');
        }}
      />
    </div>
  );
}
