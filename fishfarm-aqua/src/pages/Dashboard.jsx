import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Droplets,
  Fish,
  Gauge,
  Layers,
  ShieldCheck,
  Thermometer,
  UtensilsCrossed,
  Wind,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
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
  evaluateWaterReading,
  formatNumber,
  formatWeight,
} from '../utils/formatters';

export function Dashboard({ onNavigate }) {
  const { state, dispatch, alerts, notify } = useFarm();
  const isDark = state.settings.theme === 'dark';
  const { thresholds } = state.settings;

  // Derived metrics for Total Ponds, Fish Population, Oxygen Levels & Water Quality
  const metrics = useMemo(() => {
    const totalPonds = state.ponds.length;
    const activePonds = state.ponds.filter((p) => p.status !== 'maintenance');
    const maintenanceCount = totalPonds - activePonds.length;
    const harvestReadyCount = activePonds.filter((p) => p.status === 'harvest_ready').length;

    const totalPopulation = activePonds.reduce((sum, p) => sum + p.fishCount, 0);
    const totalBiomass = activePonds.reduce((sum, p) => sum + p.biomassKg, 0);
    const stockedPonds = activePonds.filter((p) => p.fishCount > 0);
    const avgSurvival = stockedPonds.length
      ? (
          stockedPonds.reduce((sum, p) => sum + p.survivalRate, 0) / stockedPonds.length
        ).toFixed(1)
      : '0.0';

    const doValues = activePonds.map((p) => p.waterParams.dissolvedOxygen);
    const avgDO = doValues.length
      ? Number((doValues.reduce((s, v) => s + v, 0) / doValues.length).toFixed(1))
      : 0;
    const minDO = doValues.length ? Math.min(...doValues) : 0;
    const maxDO = doValues.length ? Math.max(...doValues) : 0;

    // Water Quality Index (0-100): percentage of checked parameters within optimal bounds
    let optimalCount = 0;
    let warningCount = 0;
    let criticalCount = 0;
    let passedChecks = 0;
    let totalChecks = 0;

    let phPass = 0;
    let doPass = 0;
    let tempPass = 0;
    let nh3Pass = 0;

    activePonds.forEach((p) => {
      const wp = p.waterParams;
      const ev = evaluateWaterReading(wp, thresholds);
      if (ev.severity === 'optimal') optimalCount++;
      else if (ev.severity === 'warning') warningCount++;
      else criticalCount++;

      const checks = [
        wp.ph >= thresholds.phMin && wp.ph <= thresholds.phMax,
        wp.dissolvedOxygen >= thresholds.doMin,
        wp.temperature >= thresholds.tempMin && wp.temperature <= thresholds.tempMax,
        wp.ammonia <= thresholds.ammoniaMax,
      ];
      if (checks[0]) phPass++;
      if (checks[1]) doPass++;
      if (checks[2]) tempPass++;
      if (checks[3]) nh3Pass++;
      passedChecks += checks.filter(Boolean).length;
      totalChecks += checks.length;
    });

    const wqiScore = totalChecks > 0 ? Math.round((passedChecks / totalChecks) * 100) : 100;
    const n = activePonds.length || 1;

    return {
      totalPonds,
      activePonds,
      maintenanceCount,
      harvestReadyCount,
      totalPopulation,
      totalBiomass,
      avgSurvival,
      avgDO,
      minDO,
      maxDO,
      optimalCount,
      warningCount,
      criticalCount,
      wqiScore,
      paramRates: [
        { label: 'Dissolved O₂', pct: Math.round((doPass / n) * 100), pass: `${doPass}/${activePonds.length}` },
        { label: 'pH Balance', pct: Math.round((phPass / n) * 100), pass: `${phPass}/${activePonds.length}` },
        { label: 'Temperature', pct: Math.round((tempPass / n) * 100), pass: `${tempPass}/${activePonds.length}` },
        { label: 'Ammonia (NH₃)', pct: Math.round((nh3Pass / n) * 100), pass: `${nh3Pass}/${activePonds.length}` },
      ],
    };
  }, [state.ponds, thresholds]);

  const oxygenByPond = useMemo(() => {
    return metrics.activePonds.map((p) => {
      const doVal = p.waterParams.dissolvedOxygen;
      const status =
        doVal < thresholds.doCritical
          ? 'critical'
          : doVal < thresholds.doMin
            ? 'warning'
            : doVal >= 7.0
              ? 'high'
              : 'optimal';
      return {
        code: p.code,
        name: p.name,
        species: p.species,
        do: doVal,
        status,
      };
    });
  }, [metrics.activePonds, thresholds]);

  const waterQualityPie = useMemo(() => {
    return [
      { name: 'Optimal', value: metrics.optimalCount, color: '#22c567' },
      { name: 'Warning', value: metrics.warningCount, color: '#f59e0b' },
      { name: 'Critical', value: metrics.criticalCount, color: '#f43f5e' },
    ].filter((d) => d.value > 0);
  }, [metrics]);

  const pendingFeeds = state.feedingSchedule.filter((s) => s.status === 'pending');

  const handleMarkFed = (scheduleId) => {
    dispatch({ type: 'COMPLETE_SCHEDULED_FEED', payload: { scheduleId } });
    notify('Feeding marked complete & inventory updated');
  };

  const tooltipStyle = {
    backgroundColor: isDark ? '#082032' : '#ffffff',
    borderColor: isDark ? '#1e3a4d' : '#b9e5fc',
    borderRadius: '14px',
    fontSize: '12px',
    boxShadow: '0 8px 24px -6px rgba(2, 123, 189, 0.16)',
  };

  const barColorForStatus = (status) => {
    if (status === 'critical') return '#f43f5e';
    if (status === 'warning') return '#f59e0b';
    if (status === 'high') return '#22c567';
    return '#027bbd';
  };

  const wqiLabel =
    metrics.wqiScore >= 85
      ? 'Excellent'
      : metrics.wqiScore >= 70
        ? 'Good'
        : metrics.wqiScore >= 50
          ? 'Watch'
          : 'Critical';

  return (
    <div className="space-y-6">
      {/* Executive Ocean Blue & Light Green Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-hero-gradient text-white p-6 sm:p-8 shadow-soft">
        <div className="pointer-events-none absolute -top-24 -right-12 w-80 h-80 rounded-full bg-mint-300/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 w-72 h-72 rounded-full bg-sky-300/20 blur-3xl" />
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-white/15 text-mint-200 border border-white/20 backdrop-blur-sm">
              <span className="w-2 h-2 rounded-full bg-mint-300 animate-pulse" />
              {state.settings.farmName} · Operations Command
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
              Healthy waters, thriving stock.
            </h2>
            <p className="text-sm text-sky-100/90 leading-relaxed">
              Monitoring <strong className="text-white">{metrics.totalPonds} ponds</strong> holding{' '}
              <strong className="text-white">{formatNumber(metrics.totalPopulation)} fish</strong>{' '}
              with an average dissolved oxygen of{' '}
              <strong className="text-mint-200">{metrics.avgDO} mg/L</strong> and a{' '}
              <strong className="text-mint-200">{metrics.wqiScore}/100</strong> water quality index.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={() => onNavigate('water-quality')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-mint-400 hover:bg-mint-300 text-ocean-950 font-bold text-sm shadow-mint transition-all active:scale-[0.98]"
            >
              <Droplets className="w-4 h-4" /> Log Water Reading
            </button>
            <button
              onClick={() => onNavigate('ponds')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-sm border border-white/25 backdrop-blur-sm transition-all"
            >
              <Layers className="w-4 h-4" /> Manage Ponds
            </button>
          </div>
        </div>
      </div>

      {/* Core 4 KPI Cards: Total Ponds, Fish Population, Oxygen Levels, Water Quality */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Total Ponds"
          value={metrics.totalPonds}
          trend={`${metrics.activePonds.length} active`}
          trendUp
          subtitle={
            metrics.harvestReadyCount > 0
              ? `${metrics.harvestReadyCount} harvest ready · ${metrics.maintenanceCount} maint.`
              : `${metrics.maintenanceCount} in maintenance`
          }
          icon={Layers}
          tone="aqua"
        />
        <StatCard
          title="Fish Population"
          value={formatNumber(metrics.totalPopulation)}
          trend={`${metrics.avgSurvival}% survival`}
          trendUp={Number(metrics.avgSurvival) >= 90}
          subtitle={`${formatWeight(metrics.totalBiomass)} biomass`}
          icon={Fish}
          tone="indigo"
        />
        <StatCard
          title="Oxygen Levels"
          value={`${metrics.avgDO} mg/L`}
          trend={metrics.avgDO >= thresholds.doMin ? 'Optimal avg' : 'Low avg'}
          trendUp={metrics.avgDO >= thresholds.doMin}
          subtitle={`Range ${metrics.minDO}–${metrics.maxDO} mg/L`}
          icon={Wind}
          tone={metrics.avgDO >= thresholds.doMin ? 'emerald' : 'amber'}
        />
        <StatCard
          title="Water Quality"
          value={`${metrics.wqiScore}/100`}
          trend={wqiLabel}
          trendUp={metrics.wqiScore >= 75}
          subtitle={`${metrics.optimalCount}/${metrics.activePonds.length} ponds optimal`}
          icon={ShieldCheck}
          tone={
            metrics.wqiScore >= 80 ? 'emerald' : metrics.wqiScore >= 60 ? 'amber' : 'rose'
          }
        />
      </div>

      {/* Analytics Row 1: Oxygen Levels by Pond & Water Quality Index Donut */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2">
          <div className="flex items-start justify-between gap-4 mb-5 flex-wrap">
            <div>
              <h2 className="text-base font-extrabold text-ocean-950 dark:text-white flex items-center gap-2">
                <Wind className="w-4 h-4 text-ocean-600 dark:text-sky-400" />
                Oxygen Levels by Pond (mg/L)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Live dissolved oxygen compared against safe minimum threshold ({thresholds.doMin}{' '}
                mg/L)
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1.5 text-mint-700 dark:text-mint-300">
                <span className="w-2.5 h-2.5 rounded-full bg-mint-500" /> High (≥7.0)
              </span>
              <span className="inline-flex items-center gap-1.5 text-ocean-700 dark:text-sky-300">
                <span className="w-2.5 h-2.5 rounded-full bg-ocean-600" /> Safe
              </span>
              <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Low
              </span>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={oxygenByPond} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={isDark ? '#1e3a4d' : '#dff2fe'}
                  vertical={false}
                />
                <XAxis
                  dataKey="code"
                  tick={{ fontSize: 12, fontWeight: 600, fill: isDark ? '#94a3b8' : '#036299' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 10]}
                  tick={{ fontSize: 12, fill: isDark ? '#94a3b8' : '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  unit=" "
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value, _name, item) => [
                    `${value} mg/L (${item.payload.species})`,
                    'Dissolved O₂',
                  ]}
                  labelFormatter={(label) => {
                    const p = oxygenByPond.find((x) => x.code === label);
                    return p ? p.name : label;
                  }}
                />
                <ReferenceLine
                  y={thresholds.doMin}
                  stroke="#036299"
                  strokeDasharray="5 4"
                  strokeWidth={1.8}
                  label={{
                    value: `Min ${thresholds.doMin}`,
                    position: 'insideTopRight',
                    fill: isDark ? '#7ad0f8' : '#036299',
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                />
                <Bar dataKey="do" radius={[10, 10, 0, 0]} maxBarSize={54}>
                  {oxygenByPond.map((entry) => (
                    <Cell key={entry.code} fill={barColorForStatus(entry.status)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Water Quality Health Breakdown */}
        <Card className="flex flex-col">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <h2 className="text-base font-extrabold text-ocean-950 dark:text-white flex items-center gap-2">
                <Gauge className="w-4 h-4 text-mint-600 dark:text-mint-400" />
                Water Quality Index
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Compliance across active ponds
              </p>
            </div>
            <Badge variant={metrics.wqiScore >= 80 ? 'optimal' : 'warning'}>{wqiLabel}</Badge>
          </div>

          <div className="relative h-44 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={waterQualityPie}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={72}
                  paddingAngle={4}
                  strokeWidth={0}
                >
                  {waterQualityPie.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v, name) => [`${v} pond${v === 1 ? '' : 's'}`, name]}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-3xl font-extrabold text-ocean-950 dark:text-white tabular-nums leading-none">
                {metrics.wqiScore}
              </span>
              <span className="text-[11px] font-semibold text-mint-700 dark:text-mint-400 mt-1">
                out of 100
              </span>
            </div>
          </div>

          <div className="space-y-2.5 mt-2 pt-3 border-t border-sky-100 dark:border-slate-800">
            {metrics.paramRates.map((p) => (
              <div key={p.label}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-semibold text-ocean-900 dark:text-slate-200">
                    {p.label}
                  </span>
                  <span className="font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                    {p.pass} · {p.pct}%
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-ocean-50 dark:bg-navy-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      p.pct >= 90
                        ? 'bg-gradient-to-r from-ocean-500 to-mint-400'
                        : p.pct >= 70
                          ? 'bg-ocean-500'
                          : 'bg-amber-400'
                    }`}
                    style={{ width: `${p.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Analytics Row 2: Biomass Trend + Priority Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2">
          <div className="flex items-start justify-between gap-4 mb-5 flex-wrap">
            <div>
              <h2 className="text-base font-extrabold text-ocean-950 dark:text-white">
                Biomass Growth Trend
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Standing fish stock in metric tonnes (last 6 months)
              </p>
            </div>
            <Button variant="soft" size="sm" onClick={() => onNavigate('analytics')}>
              View analytics <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={state.monthlyTrend} margin={{ top: 5, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="biomassGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#027bbd" stopOpacity={0.35} />
                    <stop offset="55%" stopColor="#4ade88" stopOpacity={0.18} />
                    <stop offset="100%" stopColor="#4ade88" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="biomassStroke" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#027bbd" />
                    <stop offset="100%" stopColor="#22c567" />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={isDark ? '#1e3a4d' : '#dff2fe'}
                  vertical={false}
                />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 12, fill: isDark ? '#94a3b8' : '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: isDark ? '#94a3b8' : '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  unit="t"
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value) => [`${value} t`, 'Biomass']}
                />
                <Area
                  type="monotone"
                  dataKey="biomass"
                  stroke="url(#biomassStroke)"
                  strokeWidth={3}
                  fill="url(#biomassGrad)"
                  activeDot={{ r: 5, fill: '#22c567', stroke: '#ffffff', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Priority Alerts */}
        <Card className="flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-extrabold text-ocean-950 dark:text-white flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" /> Priority Alerts
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Auto-detected from sensors & stock
              </p>
            </div>
            <Badge variant={alerts.length ? 'warning' : 'optimal'}>{alerts.length}</Badge>
          </div>
          <div className="space-y-2.5 flex-1 overflow-y-auto max-h-56 pr-1 scrollbar-thin">
            {alerts.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-8">
                <CheckCircle2 className="w-8 h-8 text-mint-500 mb-2" />
                <p className="text-sm font-bold text-ocean-950 dark:text-slate-200">
                  All systems optimal
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No water quality or inventory warnings.
                </p>
              </div>
            ) : (
              alerts.slice(0, 5).map((alert) => (
                <button
                  key={alert.id}
                  onClick={() => onNavigate(alert.targetPage)}
                  className="w-full text-left p-3 rounded-2xl border border-sky-100 dark:border-slate-800 bg-ocean-50/35 dark:bg-navy-800/40 hover:bg-ocean-50 dark:hover:bg-navy-800 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <Badge variant={alert.severity} dot>
                      {alert.category}
                    </Badge>
                    <ArrowRight className="w-3.5 h-3.5 text-ocean-400" />
                  </div>
                  <p className="text-xs font-bold text-ocean-950 dark:text-slate-100">
                    {alert.title}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                    {alert.detail}
                  </p>
                </button>
              ))
            )}
          </div>
          <Button
            variant="secondary"
            size="sm"
            className="mt-4 w-full"
            onClick={() => onNavigate('alerts')}
          >
            Manage all alerts & tasks
          </Button>
        </Card>
      </div>

      {/* Bottom Row: Live Pond Water Quality Matrix & Today's Feeding */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-extrabold text-ocean-950 dark:text-white">
                Live Pond Water Quality & Population Matrix
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Real-time oxygen saturation, pH, temperature, ammonia & stock counts
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('water-quality')}>
              Full monitor <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-ocean-700/70 dark:text-slate-400 border-b border-sky-100 dark:border-slate-800">
                  <th className="pb-3 pr-4 font-bold">Pond / Species</th>
                  <th className="pb-3 px-3 font-bold">Population</th>
                  <th className="pb-3 px-3 font-bold">Oxygen (DO)</th>
                  <th className="pb-3 px-3 font-bold">pH</th>
                  <th className="pb-3 px-3 font-bold">Temp</th>
                  <th className="pb-3 px-3 font-bold">NH₃</th>
                  <th className="pb-3 pl-3 font-bold text-right">Quality</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-50 dark:divide-slate-800/80">
                {metrics.activePonds.map((pond) => {
                  const res = evaluateWaterReading(pond.waterParams, thresholds);
                  const doVal = pond.waterParams.dissolvedOxygen;
                  const doPct = Math.min(100, Math.round((doVal / 10) * 100));
                  const doLow = doVal < thresholds.doMin;
                  return (
                    <tr
                      key={pond.id}
                      onClick={() => onNavigate('water-quality')}
                      className="cursor-pointer hover:bg-ocean-50/50 dark:hover:bg-navy-800/50 transition-colors"
                    >
                      <td className="py-3.5 pr-4">
                        <div className="flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-ocean-500 to-mint-400 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                            {pond.code}
                          </span>
                          <div className="min-w-0">
                            <p className="font-bold text-ocean-950 dark:text-slate-100 truncate">
                              {pond.species}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {pond.type}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 tabular-nums font-semibold text-ocean-900 dark:text-slate-200">
                        {formatNumber(pond.fishCount)}
                      </td>
                      <td className="py-3.5 px-3 min-w-[120px]">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-bold tabular-nums">{doVal} mg/L</span>
                        </div>
                        <div className="h-1.5 w-24 rounded-full bg-ocean-50 dark:bg-navy-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              doVal < thresholds.doCritical
                                ? 'bg-rose-500'
                                : doLow
                                  ? 'bg-amber-400'
                                  : 'bg-gradient-to-r from-ocean-500 to-mint-400'
                            }`}
                            style={{ width: `${doPct}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3.5 px-3 tabular-nums font-semibold">
                        {pond.waterParams.ph}
                      </td>
                      <td className="py-3.5 px-3 tabular-nums whitespace-nowrap">
                        <span className="inline-flex items-center gap-1">
                          <Thermometer className="w-3.5 h-3.5 text-ocean-400" />
                          {pond.waterParams.temperature}°C
                        </span>
                      </td>
                      <td className="py-3.5 px-3 tabular-nums">{pond.waterParams.ammonia}</td>
                      <td className="py-3.5 pl-3 text-right">
                        <Badge variant={res.severity} dot>
                          {res.severity}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Upcoming feeding schedule */}
        <Card className="flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-extrabold text-ocean-950 dark:text-white">
                Today's Feeding
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {pendingFeeds.length} scheduled remaining
              </p>
            </div>
            <UtensilsCrossed className="w-4 h-4 text-ocean-600 dark:text-mint-400" />
          </div>
          <div className="space-y-2.5 flex-1">
            {state.feedingSchedule.slice(0, 5).map((item) => {
              const pond = state.ponds.find((p) => p.id === item.pondId);
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-ocean-50/50 dark:bg-navy-800/60 border border-sky-100/70 dark:border-slate-800"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-ocean-700 dark:text-mint-300 tabular-nums">
                        {item.time}
                      </span>
                      <span className="text-xs font-bold text-ocean-950 dark:text-slate-100 truncate">
                        {pond?.code || '—'} · {item.quantityKg} kg
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {item.feedType}
                    </p>
                  </div>
                  {item.status === 'done' ? (
                    <Badge variant="optimal">Fed</Badge>
                  ) : (
                    <Button size="sm" variant="soft" onClick={() => handleMarkFed(item.id)}>
                      Mark Fed
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
          <Button
            variant="secondary"
            size="sm"
            className="mt-4 w-full"
            onClick={() => onNavigate('feeding')}
          >
            Open feeding schedule <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        </Card>
      </div>
    </div>
  );
}
