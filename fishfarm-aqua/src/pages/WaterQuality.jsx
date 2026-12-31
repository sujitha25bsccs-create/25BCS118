import { useMemo, useState } from 'react';
import { Download, Droplets, Plus } from 'lucide-react';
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
import { Modal } from '../components/ui/Modal';
import { FormField, inputClass, selectClass } from '../components/ui/FormField';
import {
  evaluateWaterReading,
  exportToCSV,
  formatShortDate,
  generateId,
} from '../utils/formatters';

export function WaterQuality() {
  const { state, dispatch, notify, triggerOxygenAlert } = useFarm();
  const isDark = state.settings.theme === 'dark';
  const [selectedPondId, setSelectedPondId] = useState(state.ponds[0]?.id || 'all');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    pondId: state.ponds[0]?.id || '',
    date: new Date().toISOString().slice(0, 10),
    ph: '7.4',
    dissolvedOxygen: '6.8',
    temperature: '27.2',
    ammonia: '0.02',
    salinity: '0.8',
    nitrite: '0.01',
    recordedBy: state.settings.manager,
    note: '',
  });

  const filteredLogs = useMemo(() => {
    const list =
      selectedPondId === 'all'
        ? state.waterLogs
        : state.waterLogs.filter((l) => l.pondId === selectedPondId);
    return [...list].sort((a, b) => a.date.localeCompare(b.date));
  }, [state.waterLogs, selectedPondId]);

  const chartData = useMemo(() => {
    return filteredLogs.map((l) => ({
      label: formatShortDate(l.date),
      DO: l.dissolvedOxygen,
      pH: l.ph,
      Temp: l.temperature,
    }));
  }, [filteredLogs]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.pondId) {
      notify('Please select a pond', 'error');
      return;
    }
    const newLog = {
      id: generateId('wl'),
      pondId: form.pondId,
      date: form.date,
      ph: Number(form.ph),
      dissolvedOxygen: Number(form.dissolvedOxygen),
      temperature: Number(form.temperature),
      ammonia: Number(form.ammonia),
      salinity: Number(form.salinity),
      nitrite: Number(form.nitrite),
      recordedBy: form.recordedBy || state.settings.manager,
      note: form.note.trim(),
    };
    dispatch({ type: 'ADD_WATER_LOG', payload: newLog });
    const pond = state.ponds.find((p) => p.id === newLog.pondId);
    const evalRes = evaluateWaterReading(newLog, state.settings.thresholds);
    if (pond && newLog.dissolvedOxygen < state.settings.thresholds.doMin) {
      triggerOxygenAlert({
        pond,
        doValue: newLog.dissolvedOxygen,
        condition:
          newLog.dissolvedOxygen < state.settings.thresholds.doCritical ? 'critical' : 'low',
        source: 'Manual Reading',
      });
    } else {
      notify(
        evalRes.severity === 'optimal'
          ? 'Water reading logged — all optimal'
          : `Reading logged with ${evalRes.severity} alert`,
        evalRes.severity === 'optimal' ? 'success' : 'error'
      );
    }
    setModalOpen(false);
    setForm((prev) => ({ ...prev, note: '' }));
  };

  const handleExport = () => {
    const rows = filteredLogs.map((l) => ({
      Date: l.date,
      Pond: state.ponds.find((p) => p.id === l.pondId)?.name || l.pondId,
      pH: l.ph,
      DissolvedOxygen_mgL: l.dissolvedOxygen,
      Temperature_C: l.temperature,
      Ammonia_mgL: l.ammonia,
      Salinity_ppt: l.salinity,
      Nitrite_mgL: l.nitrite,
      RecordedBy: l.recordedBy,
      Note: l.note,
    }));
    exportToCSV('water-quality-logs.csv', rows);
    notify('Exported water quality CSV', 'info');
  };

  const thresholds = state.settings.thresholds;

  return (
    <div className="space-y-6">
      {/* Header controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            className={`${selectClass} w-auto`}
            value={selectedPondId}
            onChange={(e) => setSelectedPondId(e.target.value)}
          >
            <option value="all">All Ponds & Tanks</option>
            {state.ponds.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} — {p.name}
              </option>
            ))}
          </select>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Safe targets: DO ≥ {thresholds.doMin} mg/L · pH {thresholds.phMin}–{thresholds.phMax} ·
            Temp {thresholds.tempMin}–{thresholds.tempMax}°C
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={handleExport}>
            <Download className="w-4 h-4" /> Export CSV
          </Button>
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" /> Log Reading
          </Button>
        </div>
      </div>

      {/* Live Pond cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {state.ponds.map((pond) => {
          const ev = evaluateWaterReading(pond.waterParams, thresholds);
          const isSelected = selectedPondId === pond.id;
          return (
            <button
              key={pond.id}
              onClick={() => setSelectedPondId(pond.id)}
              className={`text-left rounded-2xl border p-4 transition-all bg-white dark:bg-navy-900 ${
                isSelected
                  ? 'border-aqua-500 ring-2 ring-aqua-500/20'
                  : 'border-slate-200/80 dark:border-slate-800 hover:border-aqua-300 dark:hover:border-aqua-800'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2 min-w-0">
                  <Droplets className="w-4 h-4 text-aqua-600 dark:text-aqua-400 shrink-0" />
                  <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {pond.code} — {pond.species}
                  </p>
                </div>
                <Badge variant={ev.severity} dot>
                  {ev.severity}
                </Badge>
              </div>
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="p-2 rounded-xl bg-slate-50 dark:bg-navy-800/70">
                  <p className="text-[10px] text-slate-400 uppercase">pH</p>
                  <p className="text-sm font-bold tabular-nums">{pond.waterParams.ph}</p>
                </div>
                <div className="p-2 rounded-xl bg-slate-50 dark:bg-navy-800/70">
                  <p className="text-[10px] text-slate-400 uppercase">DO</p>
                  <p className="text-sm font-bold tabular-nums">{pond.waterParams.dissolvedOxygen}</p>
                </div>
                <div className="p-2 rounded-xl bg-slate-50 dark:bg-navy-800/70">
                  <p className="text-[10px] text-slate-400 uppercase">Temp</p>
                  <p className="text-sm font-bold tabular-nums">{pond.waterParams.temperature}°</p>
                </div>
                <div className="p-2 rounded-xl bg-slate-50 dark:bg-navy-800/70">
                  <p className="text-[10px] text-slate-400 uppercase">NH₃</p>
                  <p className="text-sm font-bold tabular-nums">{pond.waterParams.ammonia}</p>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Trend Chart */}
      <Card>
        <div className="mb-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Parameter History Trend
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Dissolved Oxygen (mg/L), pH level, and Temperature (°C)
          </p>
        </div>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 5, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e3a4d' : '#e2e8f0'} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 12, fill: isDark ? '#94a3b8' : '#64748b' }}
              />
              <YAxis tick={{ fontSize: 12, fill: isDark ? '#94a3b8' : '#64748b' }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: isDark ? '#0d1f2d' : '#ffffff',
                  borderColor: isDark ? '#1e3a4d' : '#e2e8f0',
                  borderRadius: '12px',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Line type="monotone" dataKey="DO" stroke="#027bbd" strokeWidth={2.5} dot={{ r: 3.5, fill: '#027bbd' }} />
              <Line type="monotone" dataKey="pH" stroke="#22c567" strokeWidth={2.5} dot={{ r: 3.5, fill: '#22c567' }} />
              <Line type="monotone" dataKey="Temp" stroke="#35b7f1" strokeWidth={2.5} dot={{ r: 3.5, fill: '#35b7f1' }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Readings Table */}
      <Card padding="p-0" className="overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Recorded Readings</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-navy-800/70">
              <tr className="text-left text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-semibold">Date</th>
                <th className="py-3 px-3 font-semibold">Pond</th>
                <th className="py-3 px-3 font-semibold">pH</th>
                <th className="py-3 px-3 font-semibold">DO (mg/L)</th>
                <th className="py-3 px-3 font-semibold">Temp (°C)</th>
                <th className="py-3 px-3 font-semibold">NH₃</th>
                <th className="py-3 px-3 font-semibold">Salinity</th>
                <th className="py-3 px-3 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {[...filteredLogs].reverse().map((log) => {
                const pond = state.ponds.find((p) => p.id === log.pondId);
                const ev = evaluateWaterReading(log, thresholds);
                return (
                  <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-navy-800/40">
                    <td className="py-3 px-4 whitespace-nowrap tabular-nums font-medium">
                      {log.date}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">{pond?.code || '—'}</td>
                    <td className="py-3 px-3 tabular-nums">{log.ph}</td>
                    <td className="py-3 px-3 tabular-nums">{log.dissolvedOxygen}</td>
                    <td className="py-3 px-3 tabular-nums">{log.temperature}</td>
                    <td className="py-3 px-3 tabular-nums">{log.ammonia}</td>
                    <td className="py-3 px-3 tabular-nums">{log.salinity} ppt</td>
                    <td className="py-3 px-3">
                      <Badge variant={ev.severity} dot>
                        {ev.severity}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400 max-w-xs truncate">
                      {log.note || '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Log Reading Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Log Water Quality Reading"
        subtitle="Latest values automatically update the pond's live status and trigger alerts if out of range."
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
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Date">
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
            <FormField label="pH Level">
              <input
                type="number"
                step="0.1"
                className={inputClass}
                value={form.ph}
                onChange={(e) => setForm({ ...form, ph: e.target.value })}
                required
              />
            </FormField>
            <FormField label="Dissolved O₂ (mg/L)">
              <input
                type="number"
                step="0.1"
                className={inputClass}
                value={form.dissolvedOxygen}
                onChange={(e) => setForm({ ...form, dissolvedOxygen: e.target.value })}
                required
              />
            </FormField>
            <FormField label="Temperature (°C)">
              <input
                type="number"
                step="0.1"
                className={inputClass}
                value={form.temperature}
                onChange={(e) => setForm({ ...form, temperature: e.target.value })}
                required
              />
            </FormField>
            <FormField label="Ammonia (mg/L)">
              <input
                type="number"
                step="0.01"
                className={inputClass}
                value={form.ammonia}
                onChange={(e) => setForm({ ...form, ammonia: e.target.value })}
                required
              />
            </FormField>
            <FormField label="Salinity (ppt)">
              <input
                type="number"
                step="0.1"
                className={inputClass}
                value={form.salinity}
                onChange={(e) => setForm({ ...form, salinity: e.target.value })}
              />
            </FormField>
            <FormField label="Nitrite (mg/L)">
              <input
                type="number"
                step="0.01"
                className={inputClass}
                value={form.nitrite}
                onChange={(e) => setForm({ ...form, nitrite: e.target.value })}
              />
            </FormField>
          </div>

          <FormField label="Observation Note">
            <input
              className={inputClass}
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              placeholder="e.g., Aerators checked, water clarity normal"
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Reading</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
