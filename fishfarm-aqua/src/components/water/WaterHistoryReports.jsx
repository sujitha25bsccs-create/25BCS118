import { useMemo, useState } from 'react';
import {
  BarChart3,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Download,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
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
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { StatCard } from '../ui/StatCard';
import { OxygenStatusIndicator } from '../ui/OxygenStatusIndicator';
import { inputClass, selectClass } from '../ui/FormField';
import {
  evaluateWaterReading,
  exportToCSV,
  formatDate,
  formatShortDate,
} from '../../utils/formatters';

export function WaterHistoryReports({ state, notify }) {
  const isDark = state.settings.theme === 'dark';
  const th = state.settings.thresholds;

  const [pondFilter, setPondFilter] = useState('all');
  const [rangePreset, setRangePreset] = useState('14d'); // '7d' | '14d' | '30d' | 'all' | 'custom'
  const [startDate, setStartDate] = useState('2026-12-22');
  const [endDate, setEndDate] = useState('2026-12-31');
  const [expandedDay, setExpandedDay] = useState(null);

  const filteredLogs = useMemo(() => {
    const allSorted = [...state.waterLogs].sort((a, b) => a.date.localeCompare(b.date));
    const latestDateStr = allSorted[allSorted.length - 1]?.date || new Date().toISOString().slice(0, 10);
    const latestMs = new Date(latestDateStr).getTime();

    return allSorted.filter((l) => {
      if (pondFilter !== 'all' && l.pondId !== pondFilter) return false;
      const ms = new Date(l.date).getTime();
      if (rangePreset === '7d') return latestMs - ms <= 6 * 86400000;
      if (rangePreset === '14d') return latestMs - ms <= 13 * 86400000;
      if (rangePreset === '30d') return latestMs - ms <= 29 * 86400000;
      if (rangePreset === 'custom') {
        if (startDate && l.date < startDate) return false;
        if (endDate && l.date > endDate) return false;
      }
      return true;
    });
  }, [state.waterLogs, pondFilter, rangePreset, startDate, endDate]);

  // Daily aggregates for graphical reports and grouped accordion
  const dailySummary = useMemo(() => {
    const byDate = {};
    filteredLogs.forEach((l) => {
      if (!byDate[l.date]) byDate[l.date] = [];
      byDate[l.date].push(l);
    });

    return Object.entries(byDate)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, logs]) => {
        const avg = (k) => logs.reduce((s, r) => s + Number(r[k] || 0), 0) / logs.length;
        const dos = logs.map((r) => r.dissolvedOxygen);
        const optimalCount = logs.filter((r) => evaluateWaterReading(r, th).severity === 'optimal').length;
        const warningCount = logs.filter((r) => evaluateWaterReading(r, th).severity === 'warning').length;
        const criticalCount = logs.filter((r) => evaluateWaterReading(r, th).severity === 'critical').length;
        return {
          date,
          label: formatShortDate(date),
          readings: logs,
          count: logs.length,
          avgTemp: Number(avg('temperature').toFixed(1)),
          avgPh: Number(avg('ph').toFixed(2)),
          avgDO: Number(avg('dissolvedOxygen').toFixed(2)),
          minDO: Number(Math.min(...dos).toFixed(1)),
          maxDO: Number(Math.max(...dos).toFixed(1)),
          avgAmmonia: Number(avg('ammonia').toFixed(3)),
          optimalCount,
          warningCount,
          criticalCount,
          compliancePct: Math.round((optimalCount / logs.length) * 100),
        };
      });
  }, [filteredLogs, th]);

  // Pond-by-pond average comparison chart
  const pondComparison = useMemo(() => {
    const map = {};
    filteredLogs.forEach((l) => {
      const code = state.ponds.find((p) => p.id === l.pondId)?.code || l.pondId;
      if (!map[code]) map[code] = { pond: code, temp: 0, ph: 0, doVal: 0, nh3: 0, n: 0 };
      map[code].temp += l.temperature;
      map[code].ph += l.ph;
      map[code].doVal += l.dissolvedOxygen;
      map[code].nh3 += l.ammonia;
      map[code].n += 1;
    });
    return Object.values(map)
      .map((x) => ({
        pond: x.pond,
        Temp: Number((x.temp / x.n).toFixed(1)),
        pH: Number((x.ph / x.n).toFixed(2)),
        DO: Number((x.doVal / x.n).toFixed(2)),
        NH3: Number((x.nh3 / x.n).toFixed(3)),
      }))
      .sort((a, b) => a.pond.localeCompare(b.pond));
  }, [filteredLogs, state.ponds]);

  // Report KPIs
  const reportStats = useMemo(() => {
    const n = filteredLogs.length || 1;
    const avg = (k) => filteredLogs.reduce((s, r) => s + Number(r[k] || 0), 0) / n;
    const optimal = filteredLogs.filter((r) => evaluateWaterReading(r, th).severity === 'optimal').length;
    return {
      totalReadings: filteredLogs.length,
      daysCovered: dailySummary.length,
      compliancePct: filteredLogs.length ? Math.round((optimal / filteredLogs.length) * 100) : 0,
      avgDO: filteredLogs.length ? avg('dissolvedOxygen').toFixed(2) : '0.00',
      avgTemp: filteredLogs.length ? avg('temperature').toFixed(1) : '0.0',
      avgPh: filteredLogs.length ? avg('ph').toFixed(2) : '0.00',
    };
  }, [filteredLogs, dailySummary.length, th]);

  const handleExportDailyReport = () => {
    const rows = dailySummary.map((d) => ({
      Date: d.date,
      ReadingsCount: d.count,
      AvgTemp_C: d.avgTemp,
      AvgPH: d.avgPh,
      AvgDO_mgL: d.avgDO,
      MinDO_mgL: d.minDO,
      MaxDO_mgL: d.maxDO,
      AvgAmmonia_mgL: d.avgAmmonia,
      OptimalReadings: d.optimalCount,
      WarningReadings: d.warningCount,
      CriticalReadings: d.criticalCount,
      Compliance_pct: d.compliancePct,
    }));
    exportToCSV('daily-water-quality-report.csv', rows);
    notify('Exported daily water quality report CSV', 'info');
  };

  const tooltipStyle = {
    backgroundColor: isDark ? '#082032' : '#ffffff',
    borderColor: isDark ? '#1e3a4d' : '#b9e5fc',
    borderRadius: '12px',
    fontSize: '12px',
  };

  return (
    <div className="space-y-6">
      {/* Filter Toolbar */}
      <Card padding="p-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              className={`${selectClass} w-auto py-2 text-xs font-semibold`}
              value={pondFilter}
              onChange={(e) => setPondFilter(e.target.value)}
            >
              <option value="all">All Ponds (Aggregated Daily Avg)</option>
              {state.ponds.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.name}
                </option>
              ))}
            </select>

            <div className="inline-flex rounded-xl border border-sky-200/80 dark:border-slate-700 p-0.5 bg-ocean-50/70 dark:bg-navy-800">
              {[
                { id: '7d', label: '7D' },
                { id: '14d', label: '14D' },
                { id: '30d', label: '30D' },
                { id: 'all', label: 'All' },
                { id: 'custom', label: 'Custom' },
              ].map((p) => (
                <button
                  key={p.id}
                  onClick={() => setRangePreset(p.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    rangePreset === p.id
                      ? 'bg-white dark:bg-navy-900 text-ocean-700 dark:text-mint-300 shadow-sm'
                      : 'text-slate-500 hover:text-ocean-700'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {rangePreset === 'custom' && (
              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  className={`${inputClass} w-auto py-1.5 text-xs`}
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
                <span className="text-xs text-slate-400">to</span>
                <input
                  type="date"
                  className={`${inputClass} w-auto py-1.5 text-xs`}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button variant="secondary" size="sm" onClick={() => window.print()}>
              <Printer className="w-3.5 h-3.5" /> Print Report
            </Button>
            <Button variant="soft" size="sm" onClick={handleExportDailyReport}>
              <Download className="w-3.5 h-3.5" /> Export Daily CSV
            </Button>
          </div>
        </div>
      </Card>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Days Covered"
          value={reportStats.daysCovered}
          subtitle={`${reportStats.totalReadings} total daily records`}
          icon={CalendarDays}
          tone="aqua"
        />
        <StatCard
          title="Compliance Rate"
          value={`${reportStats.compliancePct}%`}
          trend={reportStats.compliancePct >= 80 ? 'Healthy' : 'Review'}
          trendUp={reportStats.compliancePct >= 80}
          subtitle="Readings within safe bounds"
          icon={ShieldCheck}
          tone={reportStats.compliancePct >= 80 ? 'emerald' : 'amber'}
        />
        <StatCard
          title="Period Avg DO"
          value={`${reportStats.avgDO} mg/L`}
          subtitle={`Safe min ≥ ${th.doMin} mg/L`}
          icon={BarChart3}
          tone="indigo"
        />
        <StatCard
          title="Avg Temp / pH"
          value={`${reportStats.avgTemp}°C · ${reportStats.avgPh}`}
          subtitle={`Safe ${th.tempMin}–${th.tempMax}°C · pH ${th.phMin}–${th.phMax}`}
          icon={CalendarDays}
          tone="emerald"
        />
      </div>

      {/* Graphical Reports Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Daily Dissolved Oxygen Avg / Min / Max */}
        <Card>
          <h3 className="text-base font-extrabold text-ocean-950 dark:text-white mb-0.5">
            Daily Dissolved Oxygen Range (mg/L)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Daily average, minimum, and maximum oxygen levels vs safe threshold
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailySummary} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="doRangeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#027bbd" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#22c567" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e3a4d' : '#dff2fe'} />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis domain={[3.5, 9]} tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <ReferenceLine
                  y={th.doMin}
                  stroke="#f59e0b"
                  strokeDasharray="5 4"
                  label={{ value: `Safe Min ${th.doMin}`, position: 'insideTopRight', fontSize: 11, fill: '#d97706' }}
                />
                <Area type="monotone" dataKey="maxDO" name="Max DO" stroke="#22c567" strokeWidth={1.8} fill="url(#doRangeGrad)" />
                <Line type="monotone" dataKey="avgDO" name="Avg DO" stroke="#027bbd" strokeWidth={2.8} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="minDO" name="Min DO" stroke="#f43f5e" strokeWidth={1.8} strokeDasharray="4 3" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Daily Temperature & pH Dual-Axis */}
        <Card>
          <h3 className="text-base font-extrabold text-ocean-950 dark:text-white mb-0.5">
            Daily Temperature &amp; pH Report
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Correlation between water temperature (°C) and pH stability
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dailySummary} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e3a4d' : '#dff2fe'} />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="left" domain={['dataMin - 1', 'dataMax + 1']} tick={{ fontSize: 11 }} unit="°" />
                <YAxis yAxisId="right" orientation="right" domain={[6.5, 9]} tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line yAxisId="left" type="monotone" dataKey="avgTemp" name="Avg Temp (°C)" stroke="#027bbd" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line yAxisId="right" type="monotone" dataKey="avgPh" name="Avg pH" stroke="#22c567" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Daily Compliance Stacked Bar */}
        <Card>
          <h3 className="text-base font-extrabold text-ocean-950 dark:text-white mb-0.5">
            Daily Reading Compliance
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Optimal vs. warning vs. critical readings recorded each day
          </p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailySummary} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e3a4d' : '#dff2fe'} vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="optimalCount" name="Optimal" stackId="a" fill="#22c567" radius={[0, 0, 0, 0]} />
                <Bar dataKey="warningCount" name="Warning" stackId="a" fill="#f59e0b" />
                <Bar dataKey="criticalCount" name="Critical" stackId="a" fill="#f43f5e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Pond-by-Pond Average Comparison */}
        <Card>
          <h3 className="text-base font-extrabold text-ocean-950 dark:text-white mb-0.5">
            Pond Average DO &amp; pH Comparison
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Average dissolved oxygen (mg/L) and pH across ponds in selected range
          </p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pondComparison} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e3a4d' : '#dff2fe'} vertical={false} />
                <XAxis dataKey="pond" tick={{ fontSize: 12, fontWeight: 600 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="DO" name="Avg DO (mg/L)" fill="#027bbd" radius={[8, 8, 0, 0]} />
                <Bar dataKey="pH" name="Avg pH" fill="#86efb2" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Grouped Daily Records Accordion */}
      <Card padding="p-0" className="overflow-hidden">
        <div className="px-5 py-4 border-b border-sky-100 dark:border-slate-800">
          <h3 className="text-base font-extrabold text-ocean-950 dark:text-white">
            Daily Water Quality Log History ({dailySummary.length} days)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Click any date row to expand individual pond readings logged that day
          </p>
        </div>

        <div className="divide-y divide-sky-100 dark:divide-slate-800">
          {[...dailySummary].reverse().map((day) => {
            const open = expandedDay === day.date;
            return (
              <div key={day.date}>
                <button
                  onClick={() => setExpandedDay(open ? null : day.date)}
                  className="w-full px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 text-left hover:bg-ocean-50/50 dark:hover:bg-navy-800/40 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <span className="px-3 py-1 rounded-xl bg-ocean-50 dark:bg-navy-800 text-ocean-800 dark:text-mint-300 text-xs font-extrabold tabular-nums">
                      {formatDate(day.date)}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">
                      {day.count} pond reading{day.count === 1 ? '' : 's'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs">
                    <span className="tabular-nums">
                      <span className="text-slate-400">Temp:</span> <strong>{day.avgTemp}°C</strong>
                    </span>
                    <span className="tabular-nums">
                      <span className="text-slate-400">pH:</span> <strong>{day.avgPh}</strong>
                    </span>
                    <span className="tabular-nums">
                      <span className="text-slate-400">NH₃:</span> <strong>{day.avgAmmonia}</strong>
                    </span>
                    <span className="tabular-nums">
                      <span className="text-slate-400">DO:</span>{' '}
                      <strong>
                        {day.avgDO} mg/L
                      </strong>{' '}
                      <span className="text-slate-400">
                        ({day.minDO}–{day.maxDO})
                      </span>
                    </span>
                    <Badge
                      variant={
                        day.criticalCount > 0
                          ? 'critical'
                          : day.warningCount > 0
                            ? 'warning'
                            : 'optimal'
                      }
                      dot
                    >
                      {day.compliancePct}% optimal
                    </Badge>
                    {open ? (
                      <ChevronUp className="w-4 h-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                </button>

                {open && (
                  <div className="px-5 pb-4 pt-1 bg-ocean-50/30 dark:bg-navy-950/30">
                    <div className="overflow-x-auto rounded-2xl border border-sky-100 dark:border-slate-800 bg-white dark:bg-navy-900">
                      <table className="w-full text-xs">
                        <thead className="bg-ocean-50/60 dark:bg-navy-800/60">
                          <tr className="text-left text-[10px] uppercase tracking-wider text-ocean-800/80 dark:text-slate-400">
                            <th className="py-2.5 px-4 font-bold">Pond</th>
                            <th className="py-2.5 px-3 font-bold">Temp</th>
                            <th className="py-2.5 px-3 font-bold">pH</th>
                            <th className="py-2.5 px-3 font-bold">Ammonia</th>
                            <th className="py-2.5 px-3 font-bold">Oxygen (DO)</th>
                            <th className="py-2.5 px-3 font-bold">By</th>
                            <th className="py-2.5 px-4 font-bold">Note</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-sky-50 dark:divide-slate-800">
                          {day.readings.map((r) => {
                            const pond = state.ponds.find((p) => p.id === r.pondId);
                            return (
                              <tr key={r.id}>
                                <td className="py-2.5 px-4 font-bold">
                                  {pond ? `${pond.code} — ${pond.species}` : r.pondId}
                                </td>
                                <td className="py-2.5 px-3 tabular-nums">{r.temperature}°C</td>
                                <td className="py-2.5 px-3 tabular-nums">{r.ph}</td>
                                <td className="py-2.5 px-3 tabular-nums">{r.ammonia} mg/L</td>
                                <td className="py-2.5 px-3">
                                  <OxygenStatusIndicator
                                    value={r.dissolvedOxygen}
                                    thresholds={th}
                                    showValue
                                    showIcon={false}
                                  />
                                </td>
                                <td className="py-2.5 px-3 text-slate-500">{r.recordedBy}</td>
                                <td className="py-2.5 px-4 text-slate-500">{r.note || '—'}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
