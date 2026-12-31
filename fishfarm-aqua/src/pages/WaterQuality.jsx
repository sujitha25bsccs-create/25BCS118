import { useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  Droplets,
  FlaskConical,
  Plus,
  ShieldCheck,
  Thermometer,
  Waves,
  Wind,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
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
  OxygenStatusIndicator,
  getOxygenCondition,
} from '../components/ui/OxygenStatusIndicator';
import { WaterHistoryReports } from '../components/water/WaterHistoryReports';
import {
  evaluateWaterReading,
  exportToCSV,
  formatShortDate,
  generateId,
} from '../utils/formatters';

function getParamStatus(key, val, th) {
  if (key === 'temperature') {
    if (val < th.tempMin - 2 || val > th.tempMax + 2) return 'critical';
    if (val < th.tempMin || val > th.tempMax) return 'warning';
    return 'optimal';
  }
  if (key === 'ph') {
    if (val < th.phMin - 0.4 || val > th.phMax + 0.4) return 'critical';
    if (val < th.phMin || val > th.phMax) return 'warning';
    return 'optimal';
  }
  if (key === 'ammonia') {
    if (val > th.ammoniaCritical) return 'critical';
    if (val > th.ammoniaMax) return 'warning';
    return 'optimal';
  }
  if (key === 'dissolvedOxygen') {
    if (val < th.doCritical) return 'critical';
    if (val < th.doMin) return 'warning';
    return 'optimal';
  }
  return 'optimal';
}

function getRangePct(val, minScale, maxScale) {
  return Math.max(2, Math.min(98, Math.round(((val - minScale) / (maxScale - minScale)) * 100)));
}

const METRIC_META = {
  temperature: {
    key: 'temperature',
    dataKey: 'Temp',
    label: 'Temperature',
    unit: '°C',
    color: '#027bbd',
    scale: [18, 36],
  },
  ph: {
    key: 'ph',
    dataKey: 'pH',
    label: 'pH Level',
    unit: '',
    color: '#22c567',
    scale: [5.5, 9.5],
  },
  ammonia: {
    key: 'ammonia',
    dataKey: 'NH3',
    label: 'Ammonia (NH₃)',
    unit: 'mg/L',
    color: '#f59e0b',
    scale: [0, 0.25],
  },
  dissolvedOxygen: {
    key: 'dissolvedOxygen',
    dataKey: 'DO',
    label: 'Dissolved Oxygen',
    unit: 'mg/L',
    color: '#35b7f1',
    scale: [0, 10],
  },
};

export function WaterQuality() {
  const { state, dispatch, notify, triggerOxygenAlert } = useFarm();
  const isDark = state.settings.theme === 'dark';
  const th = state.settings.thresholds;

  const [viewTab, setViewTab] = useState('monitor'); // 'monitor' | 'history'
  const [selectedPondId, setSelectedPondId] = useState('all');
  const [activeMetric, setActiveMetric] = useState('temperature'); // 'all' | 'temperature' | 'ph' | 'ammonia' | 'dissolvedOxygen'
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    pondId: state.ponds[0]?.id || '',
    date: new Date().toISOString().slice(0, 10),
    temperature: '27.2',
    ph: '7.4',
    ammonia: '0.02',
    dissolvedOxygen: '6.8',
    salinity: '0.8',
    nitrite: '0.01',
    recordedBy: state.settings.manager,
    note: '',
  });

  const activePonds = useMemo(
    () => state.ponds.filter((p) => p.status !== 'maintenance'),
    [state.ponds]
  );

  const targetPonds = useMemo(() => {
    if (selectedPondId === 'all') return activePonds;
    const found = state.ponds.find((p) => p.id === selectedPondId);
    return found ? [found] : activePonds;
  }, [selectedPondId, activePonds, state.ponds]);

  // Spotlight averages (or single pond values when filtered)
  const spotlight = useMemo(() => {
    const count = targetPonds.length || 1;
    const avg = (fn) => targetPonds.reduce((s, p) => s + fn(p.waterParams), 0) / count;
    const temp = Number(avg((w) => w.temperature).toFixed(1));
    const ph = Number(avg((w) => w.ph).toFixed(2));
    const ammonia = Number(avg((w) => w.ammonia).toFixed(3));
    const doVal = Number(avg((w) => w.dissolvedOxygen).toFixed(1));

    const checks = [
      getParamStatus('temperature', temp, th) === 'optimal',
      getParamStatus('ph', ph, th) === 'optimal',
      getParamStatus('ammonia', ammonia, th) === 'optimal',
      getParamStatus('dissolvedOxygen', doVal, th) === 'optimal',
    ];
    const score = Math.round((checks.filter(Boolean).length / 4) * 100);
    return { temp, ph, ammonia, doVal, score };
  }, [targetPonds, th]);

  const filteredLogs = useMemo(() => {
    return [...state.waterLogs]
      .filter((l) => selectedPondId === 'all' || l.pondId === selectedPondId)
      .filter((l) => {
        if (statusFilter === 'all') return true;
        return evaluateWaterReading(l, th).severity === statusFilter;
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [state.waterLogs, selectedPondId, statusFilter, th]);

  const chartData = useMemo(() => {
    return filteredLogs.map((l) => ({
      label: formatShortDate(l.date),
      pond: state.ponds.find((p) => p.id === l.pondId)?.code || '',
      Temp: l.temperature,
      pH: l.ph,
      NH3: l.ammonia,
      DO: l.dissolvedOxygen,
    }));
  }, [filteredLogs, state.ponds]);

  const openLogModal = (pondId = null) => {
    const target = state.ponds.find((p) => p.id === (pondId || (selectedPondId !== 'all' ? selectedPondId : state.ponds[0]?.id)));
    if (target) {
      setForm((prev) => ({
        ...prev,
        pondId: target.id,
        temperature: String(target.waterParams.temperature),
        ph: String(target.waterParams.ph),
        ammonia: String(target.waterParams.ammonia),
        dissolvedOxygen: String(target.waterParams.dissolvedOxygen),
        salinity: String(target.waterParams.salinity),
        nitrite: String(target.waterParams.nitrite),
        note: '',
      }));
    }
    setModalOpen(true);
  };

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
      temperature: Number(form.temperature),
      ph: Number(form.ph),
      ammonia: Number(form.ammonia),
      dissolvedOxygen: Number(form.dissolvedOxygen),
      salinity: Number(form.salinity) || 0,
      nitrite: Number(form.nitrite) || 0,
      recordedBy: form.recordedBy || state.settings.manager,
      note: form.note.trim(),
    };
    dispatch({ type: 'ADD_WATER_LOG', payload: newLog });
    const pond = state.ponds.find((p) => p.id === newLog.pondId);
    const evalRes = evaluateWaterReading(newLog, th);
    if (pond && newLog.dissolvedOxygen < th.doMin) {
      triggerOxygenAlert({
        pond,
        doValue: newLog.dissolvedOxygen,
        condition: getOxygenCondition(newLog.dissolvedOxygen, th),
        source: 'Manual Reading',
      });
    } else {
      notify(
        evalRes.severity === 'optimal'
          ? 'Water reading logged — all parameters normal'
          : `Reading logged with ${evalRes.severity} status`,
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
      Temperature_C: l.temperature,
      pH: l.ph,
      Ammonia_mgL: l.ammonia,
      DissolvedOxygen_mgL: l.dissolvedOxygen,
      OxygenStatus: getOxygenCondition(l.dissolvedOxygen, th),
      OverallStatus: evaluateWaterReading(l, th).severity,
      RecordedBy: l.recordedBy,
      Note: l.note,
    }));
    exportToCSV('water-quality-logs.csv', rows);
    notify('Exported water quality CSV', 'info');
  };

  const tooltipStyle = {
    backgroundColor: isDark ? '#082032' : '#ffffff',
    borderColor: isDark ? '#1e3a4d' : '#b9e5fc',
    borderRadius: '12px',
    fontSize: '12px',
  };

  const spotlightCards = [
    {
      key: 'temperature',
      label: 'Temperature',
      value: `${spotlight.temp}°C`,
      num: spotlight.temp,
      rangeLabel: `Safe: ${th.tempMin}–${th.tempMax}°C`,
      icon: Thermometer,
      scale: [18, 36],
      tone: 'from-ocean-500 to-sky-400',
    },
    {
      key: 'ph',
      label: 'pH Level',
      value: `${spotlight.ph}`,
      num: spotlight.ph,
      rangeLabel: `Safe: ${th.phMin}–${th.phMax}`,
      icon: Waves,
      scale: [5.5, 9.5],
      tone: 'from-mint-400 to-mint-600',
    },
    {
      key: 'ammonia',
      label: 'Ammonia (NH₃)',
      value: `${spotlight.ammonia} mg/L`,
      num: spotlight.ammonia,
      rangeLabel: `Safe: ≤ ${th.ammoniaMax} mg/L`,
      icon: FlaskConical,
      scale: [0, 0.25],
      tone: 'from-amber-400 to-amber-500',
    },
    {
      key: 'dissolvedOxygen',
      label: 'Dissolved Oxygen',
      value: `${spotlight.doVal} mg/L`,
      num: spotlight.doVal,
      rangeLabel: `Safe: ≥ ${th.doMin} mg/L`,
      icon: Wind,
      scale: [0, 10],
      tone: 'from-ocean-600 to-mint-500',
    },
  ];

  // Live preview status inside Log Reading modal
  const liveFormEval = {
    temperature: getParamStatus('temperature', Number(form.temperature), th),
    ph: getParamStatus('ph', Number(form.ph), th),
    ammonia: getParamStatus('ammonia', Number(form.ammonia), th),
    dissolvedOxygen: getParamStatus('dissolvedOxygen', Number(form.dissolvedOxygen), th),
  };

  const activeMeta = METRIC_META[activeMetric];

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-hero-gradient text-white p-6 sm:p-7 shadow-soft">
        <div className="pointer-events-none absolute -top-24 -right-12 w-72 h-72 rounded-full bg-mint-300/20 blur-3xl" />
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-white/15 text-mint-200 border border-white/20">
                <ShieldCheck className="w-3.5 h-3.5" />
                {selectedPondId === 'all'
                  ? 'Fleet Average Score'
                  : `${state.ponds.find((p) => p.id === selectedPondId)?.code || ''} Score`}
                : {spotlight.score}/100
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Water Quality Monitoring
            </h2>
            <p className="text-sm text-sky-100/90">
              Monitor <strong>Temperature</strong>, <strong>pH</strong>,{' '}
              <strong>Ammonia (NH₃)</strong>, and <strong>Dissolved Oxygen</strong> with daily
              history logs and graphical reports.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="inline-flex rounded-xl bg-white/15 border border-white/25 p-1 backdrop-blur-sm">
              <button
                onClick={() => setViewTab('monitor')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  viewTab === 'monitor'
                    ? 'bg-white text-ocean-900 shadow-sm'
                    : 'text-white/85 hover:text-white'
                }`}
              >
                <Droplets className="w-3.5 h-3.5" /> Live Monitor
              </button>
              <button
                onClick={() => setViewTab('history')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  viewTab === 'history'
                    ? 'bg-white text-ocean-900 shadow-sm'
                    : 'text-white/85 hover:text-white'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" /> History &amp; Reports
              </button>
            </div>
            <button
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs border border-white/25 transition-all"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
            <button
              onClick={() => openLogModal()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-mint-400 hover:bg-mint-300 text-ocean-950 font-bold text-xs shadow-mint transition-all"
            >
              <Plus className="w-4 h-4" /> Log Reading
            </button>
          </div>
        </div>
      </div>

      {viewTab === 'history' ? (
        <WaterHistoryReports state={state} notify={notify} />
      ) : (
        <>
      {/* 4 Core Parameter Spotlight Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {spotlightCards.map((c) => {
          const Icon = c.icon;
          const st = getParamStatus(c.key, c.num, th);
          const pct = getRangePct(c.num, c.scale[0], c.scale[1]);
          const selected = activeMetric === c.key;

          return (
            <button
              key={c.key}
              onClick={() => setActiveMetric(c.key)}
              className={`text-left rounded-3xl p-5 bg-white/95 dark:bg-navy-900 border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-soft ${
                selected
                  ? 'border-ocean-500 ring-2 ring-ocean-400/25 shadow-soft'
                  : 'border-sky-100/90 dark:border-slate-800 shadow-card'
              }`}
            >
              <div className="flex items-start justify-between gap-2 mb-3">
                <div
                  className={`w-10 h-10 rounded-2xl bg-gradient-to-br ${c.tone} text-white flex items-center justify-center shadow-sm`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                {c.key === 'dissolvedOxygen' ? (
                  <OxygenStatusIndicator value={c.num} thresholds={th} />
                ) : (
                  <Badge variant={st} dot>
                    {st === 'optimal' ? 'Normal' : st}
                  </Badge>
                )}
              </div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-ocean-700/70 dark:text-sky-300">
                {c.label}
              </p>
              <p className="text-2xl font-extrabold text-ocean-950 dark:text-white mt-1 tabular-nums">
                {c.value}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {c.rangeLabel}
              </p>
              {/* Position bar */}
              <div className="relative h-2 rounded-full bg-ocean-50 dark:bg-navy-800 mt-3 overflow-hidden">
                <div
                  className={`absolute inset-y-0 left-0 rounded-full transition-all ${
                    st === 'critical'
                      ? 'bg-rose-500'
                      : st === 'warning'
                        ? 'bg-amber-400'
                        : 'bg-gradient-to-r from-ocean-500 to-mint-400'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {/* Dedicated Metric Trend Chart */}
      <Card>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
          <div>
            <h3 className="text-base font-extrabold text-ocean-950 dark:text-white">
              {activeMetric === 'all'
                ? 'Combined Water Quality Trend'
                : `${activeMeta.label} Trend ${activeMeta.unit ? `(${activeMeta.unit})` : ''}`}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Select a parameter tab to inspect readings against its safe threshold bounds
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-2xl bg-ocean-50 dark:bg-navy-800 border border-sky-100 dark:border-slate-700">
            {[
              { id: 'temperature', label: 'Temp (°C)' },
              { id: 'ph', label: 'pH' },
              { id: 'ammonia', label: 'Ammonia' },
              { id: 'dissolvedOxygen', label: 'Oxygen' },
              { id: 'all', label: 'All' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveMetric(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  activeMetric === tab.id
                    ? 'bg-white dark:bg-navy-900 text-ocean-700 dark:text-mint-300 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-ocean-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            {activeMetric === 'all' ? (
              <LineChart data={chartData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e3a4d' : '#dff2fe'} />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line type="monotone" dataKey="Temp" name="Temp (°C)" stroke="#027bbd" strokeWidth={2.5} />
                <Line type="monotone" dataKey="pH" stroke="#22c567" strokeWidth={2.5} />
                <Line type="monotone" dataKey="DO" name="DO (mg/L)" stroke="#35b7f1" strokeWidth={2.5} />
              </LineChart>
            ) : (
              <AreaChart data={chartData} margin={{ top: 8, right: 16, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="metricArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={activeMeta.color} stopOpacity={0.32} />
                    <stop offset="95%" stopColor={activeMeta.color} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e3a4d' : '#dff2fe'} />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v, _n, item) => [
                    `${v} ${activeMeta.unit}${item.payload.pond ? ` (Pond ${item.payload.pond})` : ''}`,
                    activeMeta.label,
                  ]}
                />
                {activeMetric === 'temperature' && (
                  <>
                    <ReferenceLine y={th.tempMax} stroke="#f59e0b" strokeDasharray="5 4" label={{ value: `Max ${th.tempMax}°C`, position: 'insideTopRight', fontSize: 11, fill: '#d97706' }} />
                    <ReferenceLine y={th.tempMin} stroke="#036299" strokeDasharray="5 4" label={{ value: `Min ${th.tempMin}°C`, position: 'insideBottomRight', fontSize: 11, fill: '#036299' }} />
                  </>
                )}
                {activeMetric === 'ph' && (
                  <>
                    <ReferenceLine y={th.phMax} stroke="#f59e0b" strokeDasharray="5 4" label={{ value: `Max ${th.phMax}`, position: 'insideTopRight', fontSize: 11, fill: '#d97706' }} />
                    <ReferenceLine y={th.phMin} stroke="#036299" strokeDasharray="5 4" label={{ value: `Min ${th.phMin}`, position: 'insideBottomRight', fontSize: 11, fill: '#036299' }} />
                  </>
                )}
                {activeMetric === 'ammonia' && (
                  <ReferenceLine y={th.ammoniaMax} stroke="#f43f5e" strokeDasharray="5 4" label={{ value: `Safe Max ${th.ammoniaMax}`, position: 'insideTopRight', fontSize: 11, fill: '#e11d48' }} />
                )}
                {activeMetric === 'dissolvedOxygen' && (
                  <>
                    <ReferenceLine y={th.doMin} stroke="#036299" strokeDasharray="5 4" label={{ value: `Safe Min ${th.doMin}`, position: 'insideTopRight', fontSize: 11, fill: '#036299' }} />
                    <ReferenceLine y={th.doCritical} stroke="#f43f5e" strokeDasharray="4 4" label={{ value: `Critical ${th.doCritical}`, position: 'insideBottomRight', fontSize: 11, fill: '#e11d48' }} />
                  </>
                )}
                <Area
                  type="monotone"
                  dataKey={activeMeta.dataKey}
                  stroke={activeMeta.color}
                  strokeWidth={3}
                  fill="url(#metricArea)"
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Per-Pond Live Water Parameter Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {state.ponds.map((pond) => {
          const wp = pond.waterParams;
          const ev = evaluateWaterReading(wp, th);
          const isSelected = selectedPondId === pond.id;
          return (
            <Card
              key={pond.id}
              padding="p-5"
              className={`transition-all ${
                isSelected
                  ? 'border-ocean-500 ring-2 ring-ocean-400/20'
                  : 'hover:border-ocean-300 dark:hover:border-ocean-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <button
                  onClick={() => setSelectedPondId(isSelected ? 'all' : pond.id)}
                  className="flex items-center gap-2.5 min-w-0 text-left"
                >
                  <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-ocean-500 to-mint-400 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                    {pond.code}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-ocean-950 dark:text-white truncate">
                      {pond.name}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">{pond.species}</p>
                  </div>
                </button>
                <Badge variant={ev.severity} dot>
                  {ev.severity}
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { label: 'Temp', val: `${wp.temperature}°C`, st: getParamStatus('temperature', wp.temperature, th) },
                  { label: 'pH', val: wp.ph, st: getParamStatus('ph', wp.ph, th) },
                  { label: 'Ammonia', val: `${wp.ammonia} mg/L`, st: getParamStatus('ammonia', wp.ammonia, th) },
                  { label: 'Oxygen (DO)', val: `${wp.dissolvedOxygen} mg/L`, st: getParamStatus('dissolvedOxygen', wp.dissolvedOxygen, th) },
                ].map((m) => (
                  <div
                    key={m.label}
                    className={`p-2.5 rounded-xl border ${
                      m.st === 'critical'
                        ? 'bg-rose-50/70 border-rose-200 dark:bg-rose-950/30 dark:border-rose-800'
                        : m.st === 'warning'
                          ? 'bg-amber-50/70 border-amber-200 dark:bg-amber-950/30 dark:border-amber-800'
                          : 'bg-ocean-50/50 border-sky-100 dark:bg-navy-800/60 dark:border-slate-700'
                    }`}
                  >
                    <p className="text-[10px] font-bold uppercase text-slate-500">{m.label}</p>
                    <p className="text-sm font-extrabold text-ocean-950 dark:text-white tabular-nums mt-0.5">
                      {m.val}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2 mt-3.5 pt-3 border-t border-sky-100 dark:border-slate-800">
                <OxygenStatusIndicator value={wp.dissolvedOxygen} thresholds={th} />
                <Button variant="soft" size="sm" onClick={() => openLogModal(pond.id)}>
                  <Plus className="w-3.5 h-3.5" /> Log
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Historical Readings Table */}
      <Card padding="p-0" className="overflow-hidden">
        <div className="px-5 py-4 border-b border-sky-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Droplets className="w-4 h-4 text-ocean-600" />
            <h3 className="text-base font-extrabold text-ocean-950 dark:text-white">
              Recorded Water Quality Readings
            </h3>
          </div>
          <select
            className={`${selectClass} w-auto py-1.5 text-xs`}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="optimal">Optimal Only</option>
            <option value="warning">Warning Only</option>
            <option value="critical">Critical Only</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-ocean-50/70 dark:bg-navy-800/70">
              <tr className="text-left text-[11px] uppercase tracking-wider text-ocean-800/80 dark:text-slate-400">
                <th className="py-3 px-4 font-bold">Date</th>
                <th className="py-3 px-3 font-bold">Pond</th>
                <th className="py-3 px-3 font-bold">Temp (°C)</th>
                <th className="py-3 px-3 font-bold">pH</th>
                <th className="py-3 px-3 font-bold">Ammonia</th>
                <th className="py-3 px-3 font-bold">Oxygen (DO)</th>
                <th className="py-3 px-3 font-bold">Overall</th>
                <th className="py-3 px-4 font-bold">Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-50 dark:divide-slate-800">
              {[...filteredLogs].reverse().map((log) => {
                const pond = state.ponds.find((p) => p.id === log.pondId);
                const ev = evaluateWaterReading(log, th);
                return (
                  <tr key={log.id} className="hover:bg-ocean-50/40 dark:hover:bg-navy-800/40">
                    <td className="py-3 px-4 whitespace-nowrap tabular-nums font-semibold">
                      {log.date}
                    </td>
                    <td className="py-3 px-3 font-bold">{pond?.code || '—'}</td>
                    <td className="py-3 px-3 tabular-nums">{log.temperature}°C</td>
                    <td className="py-3 px-3 tabular-nums">{log.ph}</td>
                    <td className="py-3 px-3 tabular-nums">{log.ammonia} mg/L</td>
                    <td className="py-3 px-3">
                      <OxygenStatusIndicator
                        value={log.dissolvedOxygen}
                        thresholds={th}
                        showValue
                        showIcon={false}
                      />
                    </td>
                    <td className="py-3 px-3">
                      <Badge variant={ev.severity} dot>
                        {ev.severity}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 max-w-xs truncate">
                      {log.note || '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
        </>
      )}

      {/* Log Reading Modal with Live Threshold Preview */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Log Water Quality Reading"
        subtitle="Values are checked live against your safe thresholds. Low oxygen triggers an automatic alert."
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

          <div className="grid grid-cols-2 gap-4">
            <FormField
              label="Temperature (°C)"
              hint={`Target: ${th.tempMin}–${th.tempMax}°C · ${liveFormEval.temperature}`}
            >
              <input
                type="number"
                step="0.1"
                className={inputClass}
                value={form.temperature}
                onChange={(e) => setForm({ ...form, temperature: e.target.value })}
                required
              />
            </FormField>
            <FormField
              label="pH Level"
              hint={`Target: ${th.phMin}–${th.phMax} · ${liveFormEval.ph}`}
            >
              <input
                type="number"
                step="0.1"
                className={inputClass}
                value={form.ph}
                onChange={(e) => setForm({ ...form, ph: e.target.value })}
                required
              />
            </FormField>
            <FormField
              label="Ammonia — NH₃ (mg/L)"
              hint={`Safe max: ${th.ammoniaMax} mg/L · ${liveFormEval.ammonia}`}
            >
              <input
                type="number"
                step="0.01"
                className={inputClass}
                value={form.ammonia}
                onChange={(e) => setForm({ ...form, ammonia: e.target.value })}
                required
              />
            </FormField>
            <FormField
              label="Dissolved Oxygen (mg/L)"
              hint={`Safe min: ${th.doMin} mg/L · ${getOxygenCondition(Number(form.dissolvedOxygen), th)}`}
            >
              <input
                type="number"
                step="0.1"
                className={inputClass}
                value={form.dissolvedOxygen}
                onChange={(e) => setForm({ ...form, dissolvedOxygen: e.target.value })}
                required
              />
            </FormField>
          </div>

          <FormField label="Observation Note">
            <input
              className={inputClass}
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              placeholder="e.g., Afternoon test normal, aeration steady"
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
