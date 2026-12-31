import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Download,
  Fan,
  Pause,
  Play,
  Radio,
  RefreshCw,
  ShieldCheck,
  Thermometer,
  Wind,
} from 'lucide-react';
import {
  CartesianGrid,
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
import { StatCard } from '../components/ui/StatCard';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import {
  OxygenStatusIndicator,
  OxygenStatusLegend,
  getOxygenCondition,
  getOxygenConfig,
} from '../components/ui/OxygenStatusIndicator';
import { exportToCSV, generateId } from '../utils/formatters';

const LINE_COLORS = ['#027bbd', '#22c567', '#35b7f1', '#0ea5e9', '#16a352', '#86efb2'];
const MAX_HISTORY_POINTS = 20;

// Approximate freshwater 100% O2 saturation (mg/L) from temperature (°C)
function estimateDOSaturationPct(doMgL, tempC) {
  const maxSat = Math.max(4, 14.62 - 0.3898 * tempC + 0.006969 * tempC * tempC - 0.00005897 * tempC ** 3);
  return Math.min(150, Math.round((doMgL / maxSat) * 100));
}

function formatClock(date = new Date()) {
  return date.toLocaleTimeString('en-US', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function OxygenRadialGauge({ value, max = 10, status }) {
  const pct = Math.max(0, Math.min(1, value / max));
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const arcLen = circumference * 0.75; // 270-degree gauge
  const dashOffset = arcLen * (1 - pct);
  const stroke = getOxygenConfig(status).stroke;

  return (
    <div className="relative w-28 h-28 flex items-center justify-center shrink-0">
      <svg className="w-28 h-28 -rotate-[225deg]" viewBox="0 0 100 100">
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="currentColor"
          className="text-ocean-100 dark:text-navy-800"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={`${arcLen} ${circumference}`}
        />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={stroke}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={`${arcLen} ${circumference}`}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset 550ms ease, stroke 350ms ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center pt-1">
        <span className="text-2xl font-extrabold text-ocean-950 dark:text-white tabular-nums leading-none">
          {value.toFixed(1)}
        </span>
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-1">
          mg/L
        </span>
      </div>
    </div>
  );
}

export function OxygenMonitor() {
  const { state, dispatch, notify, triggerOxygenAlert, resolveOxygenAlertByPond } = useFarm();
  const isDark = state.settings.theme === 'dark';
  const { thresholds } = state.settings;

  const monitoredPonds = useMemo(
    () => state.ponds.filter((p) => p.status !== 'maintenance'),
    [state.ponds]
  );

  const [isLive, setIsLive] = useState(true);
  const [intervalMs, setIntervalMs] = useState(3000);
  const [selectedCodes, setSelectedCodes] = useState(() =>
    monitoredPonds.map((p) => p.code)
  );
  const [aerators, setAerators] = useState({}); // { pondId: boolean }
  const [events, setEvents] = useState(() => [
    {
      id: generateId('ev'),
      time: formatClock(),
      level: 'info',
      msg: 'Live simulated telemetry stream connected across active ponds.',
    },
  ]);

  const buildInitialReadings = () => {
    const map = {};
    monitoredPonds.forEach((p) => {
      map[p.id] = {
        do: p.waterParams.dissolvedOxygen,
        prevDo: p.waterParams.dissolvedOxygen,
        temp: p.waterParams.temperature,
      };
    });
    return map;
  };

  const buildInitialHistory = () => {
    const now = Date.now();
    const seed = [];
    for (let i = 7; i >= 0; i--) {
      const point = { time: formatClock(new Date(now - i * 3000)) };
      monitoredPonds.forEach((p) => {
        const wobble = Number(((Math.sin(i * 0.9 + p.code.charCodeAt(0)) * 0.14)).toFixed(2));
        point[p.code] = Number(Math.max(2.0, Math.min(9.8, p.waterParams.dissolvedOxygen + wobble)).toFixed(2));
      });
      seed.push(point);
    }
    return seed;
  };

  const [readings, setReadings] = useState(buildInitialReadings);
  const [history, setHistory] = useState(buildInitialHistory);
  const [lastTick, setLastTick] = useState(() => formatClock());

  const aeratorsRef = useRef(aerators);
  aeratorsRef.current = aerators;
  const readingsRef = useRef(readings);
  readingsRef.current = readings;

  const pushEvent = (level, msg) => {
    setEvents((prev) => [{ id: generateId('ev'), time: formatClock(), level, msg }, ...prev].slice(0, 12));
  };

  const stepTelemetry = () => {
    const prevMap = readingsRef.current;
    const nextPoint = { time: formatClock() };
    const nextReadings = { ...prevMap };
    const alertsToFire = [];
    const recoveries = [];

    monitoredPonds.forEach((pond) => {
      const curr = prevMap[pond.id] || {
        do: pond.waterParams.dissolvedOxygen,
        prevDo: pond.waterParams.dissolvedOxygen,
        temp: pond.waterParams.temperature,
      };
      const boosted = Boolean(aeratorsRef.current[pond.id]);
      const drift = boosted
        ? 0.08 + Math.random() * 0.12
        : (Math.random() - 0.5) * 0.24;
      const pull = boosted ? 0 : (pond.waterParams.dissolvedOxygen - curr.do) * 0.06;
      const nextDo = Number(
        Math.max(2.4, Math.min(9.6, curr.do + drift + pull)).toFixed(2)
      );
      const nextTemp = Number(
        Math.max(18, Math.min(35, curr.temp + (Math.random() - 0.5) * 0.08)).toFixed(1)
      );

      nextReadings[pond.id] = { do: nextDo, prevDo: curr.do, temp: nextTemp };
      nextPoint[pond.code] = nextDo;

      const prevCond = getOxygenCondition(curr.do, thresholds);
      const nextCond = getOxygenCondition(nextDo, thresholds);
      if (prevCond !== nextCond) {
        if (nextCond === 'critical') {
          pushEvent('critical', `${pond.code} entered CRITICAL oxygen (${nextDo} mg/L)!`);
          alertsToFire.push({ pond, doValue: nextDo, condition: 'critical' });
        } else if (nextCond === 'low') {
          pushEvent('warning', `${pond.code} entered LOW oxygen condition (${nextDo} mg/L)`);
          alertsToFire.push({ pond, doValue: nextDo, condition: 'low' });
        } else {
          pushEvent('optimal', `${pond.code} returned to NORMAL oxygen (${nextDo} mg/L)`);
          recoveries.push({ pond, doValue: nextDo });
        }
      }
    });

    setReadings(nextReadings);
    setHistory((prev) => [...prev.slice(-(MAX_HISTORY_POINTS - 1)), nextPoint]);
    setLastTick(nextPoint.time);

    // Emit global automatic alerts & recoveries outside state updater
    alertsToFire.forEach((a) =>
      triggerOxygenAlert({ pond: a.pond, doValue: a.doValue, condition: a.condition, source: 'Live Stream' })
    );
    recoveries.forEach((r) => resolveOxygenAlertByPond(r.pond, r.doValue));
  };

  useEffect(() => {
    if (!isLive) return;
    const timer = setInterval(stepTelemetry, intervalMs);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLive, intervalMs, monitoredPonds.length, thresholds.doMin, thresholds.doCritical]);

  const togglePondLine = (code) => {
    setSelectedCodes((prev) =>
      prev.includes(code)
        ? prev.length === 1
          ? prev
          : prev.filter((c) => c !== code)
        : [...prev, code]
    );
  };

  const toggleAerator = (pond) => {
    setAerators((prev) => {
      const nextVal = !prev[pond.id];
      pushEvent(
        nextVal ? 'optimal' : 'info',
        nextVal
          ? `Boost aeration activated on ${pond.code} (${pond.name})`
          : `Boost aeration turned off on ${pond.code}`
      );
      return { ...prev, [pond.id]: nextVal };
    });
  };

  const boostAllAerators = () => {
    const next = {};
    monitoredPonds.forEach((p) => {
      next[p.id] = true;
    });
    setAerators(next);
    pushEvent('optimal', 'Emergency boost aeration enabled across ALL active ponds.');
    notify('All pond aerators set to Boost mode');
  };

  const syncSnapshotToRecords = () => {
    const today = new Date().toISOString().slice(0, 10);
    monitoredPonds.forEach((pond) => {
      const r = readings[pond.id];
      if (!r) return;
      dispatch({
        type: 'ADD_WATER_LOG',
        payload: {
          id: generateId('wl'),
          pondId: pond.id,
          date: today,
          ph: pond.waterParams.ph,
          dissolvedOxygen: Number(r.do.toFixed(1)),
          temperature: r.temp,
          ammonia: pond.waterParams.ammonia,
          salinity: pond.waterParams.salinity,
          nitrite: pond.waterParams.nitrite,
          recordedBy: state.settings.manager,
          note: `Live Oxygen Monitor snapshot (${lastTick})`,
        },
      });
    });
    pushEvent('info', `Saved live DO snapshot (${lastTick}) to Water Quality logs.`);
    notify('Live DO snapshot saved to Water Quality records');
  };

  const exportLiveCSV = () => {
    exportToCSV('live-oxygen-telemetry.csv', history);
    notify('Exported live DO telemetry CSV', 'info');
  };

  // Summary metrics
  const summary = useMemo(() => {
    const items = monitoredPonds.map((p) => {
      const r = readings[p.id] || {
        do: p.waterParams.dissolvedOxygen,
        prevDo: p.waterParams.dissolvedOxygen,
        temp: p.waterParams.temperature,
      };
      return { pond: p, ...r, status: getOxygenCondition(r.do, thresholds) };
    });
    if (items.length === 0) {
      return {
        avg: 0,
        low: null,
        high: null,
        belowMin: 0,
        counts: { normal: 0, low: 0, critical: 0 },
        items: [],
      };
    }
    const avg = items.reduce((s, i) => s + i.do, 0) / items.length;
    const sorted = [...items].sort((a, b) => a.do - b.do);
    const counts = {
      normal: items.filter((i) => i.status === 'normal').length,
      low: items.filter((i) => i.status === 'low').length,
      critical: items.filter((i) => i.status === 'critical').length,
    };
    return {
      avg: Number(avg.toFixed(2)),
      low: sorted[0],
      high: sorted[sorted.length - 1],
      belowMin: counts.low + counts.critical,
      counts,
      items,
    };
  }, [monitoredPonds, readings, thresholds]);

  return (
    <div className="space-y-6">
      {/* Live Telemetry Hero Bar */}
      <div className="relative overflow-hidden rounded-3xl bg-hero-gradient text-white p-6 sm:p-7 shadow-soft">
        <div className="pointer-events-none absolute -top-24 -right-12 w-72 h-72 rounded-full bg-mint-300/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 w-64 h-64 rounded-full bg-sky-300/20 blur-3xl" />

        <div className="relative flex flex-col xl:flex-row xl:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-white/15 border border-white/20 backdrop-blur-sm">
                <span
                  className={`w-2 h-2 rounded-full ${
                    isLive ? 'bg-mint-300 animate-pulse' : 'bg-amber-300'
                  }`}
                />
                {isLive ? 'Live Stream Active' : 'Stream Paused'}
              </span>
              <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/10 text-sky-100 border border-white/15">
                Simulated Sensor Feed · Last tick {lastTick}
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Real-Time Oxygen Monitoring
            </h2>
            <p className="text-sm text-sky-100/90">
              Streaming dissolved oxygen (mg/L), O₂ saturation, and aerator boost controls across{' '}
              <strong className="text-white">{monitoredPonds.length} active ponds</strong>. Safe
              minimum threshold: <strong className="text-mint-200">{thresholds.doMin} mg/L</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              value={intervalMs}
              onChange={(e) => setIntervalMs(Number(e.target.value))}
              className="px-3 py-2.5 rounded-xl text-xs font-bold bg-white/15 text-white border border-white/25 backdrop-blur-sm focus:outline-none"
              aria-label="Refresh interval"
            >
              <option value={2000} className="text-ocean-950">Every 2s</option>
              <option value={3000} className="text-ocean-950">Every 3s</option>
              <option value={5000} className="text-ocean-950">Every 5s</option>
              <option value={10000} className="text-ocean-950">Every 10s</option>
            </select>

            <button
              onClick={() => setIsLive((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-mint-400 hover:bg-mint-300 text-ocean-950 font-bold text-xs shadow-mint transition-all"
            >
              {isLive ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isLive ? 'Pause Feed' : 'Resume Feed'}
            </button>

            <button
              onClick={stepTelemetry}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs border border-white/25 transition-all"
              title="Force sample tick"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Sample Now
            </button>

            <button
              onClick={boostAllAerators}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-mint-400/90 hover:text-ocean-950 text-white font-semibold text-xs border border-white/25 transition-all"
            >
              <Fan className="w-3.5 h-3.5" /> Boost All
            </button>
          </div>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Fleet Avg Oxygen"
          value={`${summary.avg.toFixed(2)} mg/L`}
          trend={summary.avg >= thresholds.doMin ? 'Optimal avg' : 'Below min'}
          trendUp={summary.avg >= thresholds.doMin}
          subtitle={`${monitoredPonds.length} live probes`}
          icon={Wind}
          tone="aqua"
        />
        <StatCard
          title="Lowest Pond DO"
          value={summary.low ? `${summary.low.do.toFixed(2)} mg/L` : '—'}
          trend={summary.low ? `Pond ${summary.low.pond.code}` : ''}
          trendUp={summary.low ? summary.low.do >= thresholds.doMin : true}
          subtitle={summary.low?.pond.species || 'No active ponds'}
          icon={AlertTriangle}
          tone={
            summary.low && summary.low.do < thresholds.doCritical
              ? 'rose'
              : summary.low && summary.low.do < thresholds.doMin
                ? 'amber'
                : 'emerald'
          }
        />
        <StatCard
          title="Highest Pond DO"
          value={summary.high ? `${summary.high.do.toFixed(2)} mg/L` : '—'}
          trend={summary.high ? `Pond ${summary.high.pond.code}` : ''}
          trendUp
          subtitle={summary.high?.pond.species || '—'}
          icon={ShieldCheck}
          tone="emerald"
        />
        <StatCard
          title="Below Safe Min"
          value={summary.belowMin}
          trend={summary.belowMin === 0 ? 'All safe' : 'Action needed'}
          trendUp={summary.belowMin === 0}
          subtitle={`Threshold ≥ ${thresholds.doMin} mg/L`}
          icon={Radio}
          tone={summary.belowMin === 0 ? 'emerald' : 'amber'}
        />
      </div>

      {/* Status Legend & Live Condition Counts */}
      <Card padding="p-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-ocean-950 dark:text-white">
              Oxygen Level Status Overview
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live count of ponds in Normal, Low, and Critical dissolved oxygen conditions
            </p>
          </div>
          <OxygenStatusLegend thresholds={thresholds} counts={summary.counts} />
        </div>
      </Card>

      {/* Per-Pond Live Radial Gauge Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {summary.items.map(({ pond, do: doVal, prevDo, temp, status }) => {
          const delta = Number((doVal - prevDo).toFixed(2));
          const satPct = estimateDOSaturationPct(doVal, temp);
          const boosted = Boolean(aerators[pond.id]);
          const sparkData = history.map((h) => ({ time: h.time, val: h[pond.code] ?? doVal }));

          return (
            <Card
              key={pond.id}
              padding="p-5"
              className={`flex flex-col transition-all duration-200 hover:shadow-soft ${
                status === 'critical'
                  ? 'border-rose-300 ring-2 ring-rose-200/70 dark:border-rose-700 dark:ring-rose-900/40'
                  : status === 'low'
                    ? 'border-amber-300 ring-1 ring-amber-200/70 dark:border-amber-700'
                    : ''
              }`}
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-2 mb-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-ocean-500 to-mint-400 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                    {pond.code}
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-extrabold text-ocean-950 dark:text-white truncate">
                      {pond.name}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {pond.species} · {pond.type}
                    </p>
                  </div>
                </div>
                <OxygenStatusIndicator condition={status} />
              </div>

              {/* Gauge + Live Stats */}
              <div className="flex items-center gap-4">
                <OxygenRadialGauge value={doVal} status={status} />
                <div className="flex-1 space-y-2 min-w-0">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">Delta</span>
                    <span
                      className={`inline-flex items-center gap-0.5 font-bold tabular-nums ${
                        delta >= 0
                          ? 'text-mint-700 dark:text-mint-300'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {delta >= 0 ? (
                        <ArrowUp className="w-3 h-3" />
                      ) : (
                        <ArrowDown className="w-3 h-3" />
                      )}
                      {delta >= 0 ? `+${delta.toFixed(2)}` : delta.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">O₂ Saturation</span>
                    <span className="font-bold text-ocean-950 dark:text-white tabular-nums">
                      {satPct}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 inline-flex items-center gap-1">
                      <Thermometer className="w-3 h-3 text-ocean-400" /> Temp
                    </span>
                    <span className="font-bold text-ocean-950 dark:text-white tabular-nums">
                      {temp}°C
                    </span>
                  </div>
                </div>
              </div>

              {/* Mini sparkline */}
              <div className="h-14 mt-3 -mx-1">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={sparkData}>
                    <YAxis domain={['dataMin - 0.5', 'dataMax + 0.5']} hide />
                    <Line
                      type="monotone"
                      dataKey="val"
                      stroke={getOxygenConfig(status).stroke}
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              {/* Aerator Control Footer */}
              <div className="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-sky-100 dark:border-slate-800">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
                  <Fan
                    className={`w-3.5 h-3.5 ${
                      boosted ? 'text-mint-500 animate-spin' : 'text-slate-400'
                    }`}
                  />
                  {boosted ? 'Aerator Boosting (+O₂)' : 'Aerator Auto'}
                </span>
                <Button
                  size="sm"
                  variant={boosted ? 'soft' : 'secondary'}
                  onClick={() => toggleAerator(pond)}
                >
                  {boosted ? 'Stop Boost' : 'Boost O₂'}
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Multi-Pond Live Stream Chart + Live Event Feed */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-extrabold text-ocean-950 dark:text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-ocean-600" /> Multi-Pond Live DO Stream
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Rolling window of the last {history.length} sensor ticks (click pond pills to filter)
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={exportLiveCSV}>
                <Download className="w-3.5 h-3.5" /> CSV
              </Button>
              <Button variant="soft" size="sm" onClick={syncSnapshotToRecords}>
                Save Snapshot
              </Button>
            </div>
          </div>

          {/* Filter pills */}
          <div className="flex flex-wrap items-center gap-2 mb-4">
            {monitoredPonds.map((pond, idx) => {
              const active = selectedCodes.includes(pond.code);
              const color = LINE_COLORS[idx % LINE_COLORS.length];
              return (
                <button
                  key={pond.id}
                  onClick={() => togglePondLine(pond.code)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-all ${
                    active
                      ? 'bg-white dark:bg-navy-800 text-ocean-950 dark:text-white border-sky-200 dark:border-slate-600 shadow-sm'
                      : 'bg-slate-50 dark:bg-navy-900 text-slate-400 border-transparent opacity-60'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: color }} />
                  {pond.code}
                </button>
              );
            })}
          </div>

          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={history} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={isDark ? '#1e3a4d' : '#dff2fe'}
                />
                <XAxis
                  dataKey="time"
                  tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#64748b' }}
                />
                <YAxis
                  domain={[2.5, 9.5]}
                  tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#64748b' }}
                  unit=" "
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#082032' : '#ffffff',
                    borderColor: isDark ? '#1e3a4d' : '#b9e5fc',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <ReferenceLine
                  y={thresholds.doMin}
                  stroke="#036299"
                  strokeDasharray="5 4"
                  label={{
                    value: `Safe Min ${thresholds.doMin}`,
                    position: 'insideTopRight',
                    fill: isDark ? '#7ad0f8' : '#036299',
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                />
                <ReferenceLine
                  y={thresholds.doCritical}
                  stroke="#f43f5e"
                  strokeDasharray="4 4"
                  label={{
                    value: `Critical ${thresholds.doCritical}`,
                    position: 'insideBottomRight',
                    fill: '#f43f5e',
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                />
                {monitoredPonds.map((pond, idx) =>
                  selectedCodes.includes(pond.code) ? (
                    <Line
                      key={pond.id}
                      type="monotone"
                      dataKey={pond.code}
                      name={`${pond.code} (${pond.species})`}
                      stroke={LINE_COLORS[idx % LINE_COLORS.length]}
                      strokeWidth={2.5}
                      dot={false}
                      isAnimationActive={false}
                    />
                  ) : null
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Live Telemetry Event Log */}
        <Card className="flex flex-col">
          <div className="mb-4">
            <h3 className="text-base font-extrabold text-ocean-950 dark:text-white flex items-center gap-2">
              <Radio className="w-4 h-4 text-mint-600" /> Live Event Log
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Threshold alerts & aerator actions
            </p>
          </div>
          <div className="space-y-2.5 flex-1 overflow-y-auto max-h-80 pr-1 scrollbar-thin">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="p-3 rounded-2xl border border-sky-100 dark:border-slate-800 bg-ocean-50/40 dark:bg-navy-800/50 text-xs"
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <Badge variant={ev.level === 'optimal' ? 'optimal' : ev.level === 'critical' ? 'critical' : ev.level === 'warning' ? 'warning' : 'info'} dot>
                    {ev.level}
                  </Badge>
                  <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                    {ev.time}
                  </span>
                </div>
                <p className="text-slate-700 dark:text-slate-200 font-medium leading-snug">
                  {ev.msg}
                </p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
