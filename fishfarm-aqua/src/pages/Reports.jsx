import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileDown,
  FileSpreadsheet,
  FileText,
  Fish,
  HeartPulse,
  Wind,
} from 'lucide-react';
import { useFarm } from '../context/FarmContext';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { OxygenStatusIndicator, getOxygenCondition } from '../components/ui/OxygenStatusIndicator';
import {
  downloadFullFarmReportPDF,
  downloadHealthReportPDF,
  downloadOxygenReportPDF,
  downloadProductionReportPDF,
} from '../utils/pdfReports';
import {
  exportToCSV,
  formatCurrency,
  formatDate,
  formatNumber,
  formatWeight,
} from '../utils/formatters';

export function Reports() {
  const { state, notify } = useFarm();
  const [pondId, setPondId] = useState('all');
  const [previewTab, setPreviewTab] = useState('health'); // 'health' | 'oxygen' | 'production'
  const [downloading, setDownloading] = useState('');

  const th = state.settings.thresholds;
  const currency = state.settings.currency;

  const scopeLabel = useMemo(() => {
    if (pondId === 'all') return 'All Ponds';
    const p = state.ponds.find((x) => x.id === pondId);
    return p ? `${p.code} — ${p.name}` : 'Selected Pond';
  }, [pondId, state.ponds]);

  const scopedPonds = useMemo(
    () => (pondId === 'all' ? state.ponds : state.ponds.filter((p) => p.id === pondId)),
    [pondId, state.ponds]
  );

  const scopedHealth = useMemo(
    () =>
      pondId === 'all'
        ? state.healthRecords || []
        : (state.healthRecords || []).filter((r) => r.pondId === pondId),
    [pondId, state.healthRecords]
  );

  const scopedHarvests = useMemo(
    () =>
      pondId === 'all'
        ? state.harvests || []
        : (state.harvests || []).filter((h) => h.pondId === pondId),
    [pondId, state.harvests]
  );

  const scopedActivePonds = scopedPonds.filter((p) => p.status !== 'maintenance');
  const avgDO = scopedActivePonds.length
    ? (
        scopedActivePonds.reduce((s, p) => s + p.waterParams.dissolvedOxygen, 0) /
        scopedActivePonds.length
      ).toFixed(1)
    : '0.0';
  const totalBiomass = scopedPonds.reduce((s, p) => s + p.biomassKg, 0);
  const totalHarvestKg = scopedHarvests.reduce((s, h) => s + h.weightKg, 0);
  const totalRevenue = scopedHarvests.reduce((s, h) => s + h.revenue, 0);
  const activeCases = scopedHealth.filter((r) => r.status === 'active').length;
  const belowSafeDO = scopedActivePonds.filter(
    (p) => getOxygenCondition(p.waterParams.dissolvedOxygen, th) !== 'normal'
  ).length;

  const runPdfDownload = (key, fn, label) => {
    setDownloading(key);
    try {
      fn(state, pondId);
      notify(`Downloaded ${label} (${scopeLabel})`);
    } catch (err) {
      notify(`Failed to generate PDF: ${err?.message || 'Unknown error'}`, 'error');
    } finally {
      setTimeout(() => setDownloading(''), 300);
    }
  };

  const handleExportCSV = () => {
    if (previewTab === 'health') {
      exportToCSV(
        'fish-health-report.csv',
        scopedHealth.map((r) => ({
          Date: r.dateObserved,
          Pond: state.ponds.find((p) => p.id === r.pondId)?.name || r.pondId,
          Disease: r.disease,
          Category: r.category,
          Severity: r.severity,
          Status: r.status,
          Symptoms: (r.symptoms || []).join('; '),
          Treatments: r.treatments?.length || 0,
        }))
      );
    } else if (previewTab === 'oxygen') {
      exportToCSV(
        'oxygen-levels-report.csv',
        scopedActivePonds.map((p) => ({
          Code: p.code,
          Pond: p.name,
          Species: p.species,
          DO_mgL: p.waterParams.dissolvedOxygen,
          Status: getOxygenCondition(p.waterParams.dissolvedOxygen, th),
          Temp_C: p.waterParams.temperature,
          pH: p.waterParams.ph,
        }))
      );
    } else {
      exportToCSV(
        'fish-production-report.csv',
        scopedHarvests.map((h) => ({
          Date: h.date,
          Pond: state.ponds.find((p) => p.id === h.pondId)?.name || h.pondId,
          Species: h.species,
          Weight_kg: h.weightKg,
          PricePerKg: h.pricePerKg,
          Revenue: h.revenue,
          Buyer: h.buyer,
          Grade: h.grade,
        }))
      );
    }
    notify(`Exported ${previewTab} report CSV`, 'info');
  };

  const reportCards = [
    {
      key: 'health',
      title: 'Fish Health Report',
      subtitle: 'Diseases, symptoms, severity status & treatment history',
      icon: HeartPulse,
      accent: 'from-rose-500 to-ocean-600',
      badge: `${scopedHealth.length} cases`,
      metric: `${activeCases} active`,
      metricLabel: `${scopedHealth.reduce((s, r) => s + (r.treatments?.length || 0), 0)} treatments logged`,
      onDownload: () => runPdfDownload('health', downloadHealthReportPDF, 'Fish Health Report PDF'),
    },
    {
      key: 'oxygen',
      title: 'Oxygen Levels Report',
      subtitle: 'DO levels, Normal / Low / Critical status, alerts & logs',
      icon: Wind,
      accent: 'from-ocean-600 to-mint-500',
      badge: `${scopedActivePonds.length} ponds`,
      metric: `${avgDO} mg/L`,
      metricLabel: belowSafeDO > 0 ? `${belowSafeDO} below safe limit` : 'All ponds normal',
      onDownload: () => runPdfDownload('oxygen', downloadOxygenReportPDF, 'Oxygen Levels Report PDF'),
    },
    {
      key: 'production',
      title: 'Fish Production Report',
      subtitle: 'Stock biomass, growth sampling, harvests, revenue & costs',
      icon: Fish,
      accent: 'from-mint-500 to-ocean-600',
      badge: `${scopedHarvests.length} harvests`,
      metric: formatWeight(totalBiomass),
      metricLabel: `${formatWeight(totalHarvestKg)} harvested · ${formatCurrency(totalRevenue, currency)}`,
      onDownload: () =>
        runPdfDownload('production', downloadProductionReportPDF, 'Fish Production Report PDF'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-hero-gradient text-white p-6 sm:p-7 shadow-soft">
        <div className="pointer-events-none absolute -top-24 -right-12 w-72 h-72 rounded-full bg-mint-300/20 blur-3xl" />
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-white/15 text-mint-200 border border-white/20">
              <FileText className="w-3.5 h-3.5" /> Branded PDF Export Center
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Reports &amp; PDF Downloads
            </h2>
            <p className="text-sm text-sky-100/90">
              Generate downloadable, print-ready <strong>PDF reports</strong> for{' '}
              <strong>Fish Health</strong>, <strong>Oxygen Levels</strong>, and{' '}
              <strong>Fish Production</strong> — filtered by all ponds or any single pond.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <select
              className="px-3.5 py-2.5 rounded-xl text-xs font-bold bg-white/15 text-white border border-white/25 backdrop-blur-sm focus:outline-none"
              value={pondId}
              onChange={(e) => setPondId(e.target.value)}
            >
              <option value="all" className="text-ocean-950">Scope: All Ponds</option>
              {state.ponds.map((p) => (
                <option key={p.id} value={p.id} className="text-ocean-950">
                  {p.code} — {p.name}
                </option>
              ))}
            </select>
            <button
              onClick={() =>
                runPdfDownload('full', downloadFullFarmReportPDF, 'Full Farm Report PDF')
              }
              disabled={Boolean(downloading)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-mint-400 hover:bg-mint-300 text-ocean-950 font-bold text-xs shadow-mint transition-all disabled:opacity-60"
            >
              <FileDown className="w-4 h-4" />
              {downloading === 'full' ? 'Generating…' : 'Download Full Farm PDF'}
            </button>
          </div>
        </div>
      </div>

      {/* 3 Downloadable PDF Report Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {reportCards.map((rc) => {
          const Icon = rc.icon;
          const isSelected = previewTab === rc.key;
          return (
            <Card
              key={rc.key}
              padding="p-6"
              className={`flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-soft ${
                isSelected
                  ? 'border-ocean-500 ring-2 ring-ocean-400/25 shadow-soft'
                  : ''
              }`}
            >
              <div className="flex items-start justify-between gap-2 mb-4">
                <div
                  className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${rc.accent} text-white flex items-center justify-center shadow-sm`}
                >
                  <Icon className="w-6 h-6" />
                </div>
                <Badge variant="active">{rc.badge}</Badge>
              </div>

              <h3 className="text-base font-extrabold text-ocean-950 dark:text-white">
                {rc.title}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed flex-1">
                {rc.subtitle}
              </p>

              <div className="my-4 p-3.5 rounded-2xl bg-ocean-50/60 dark:bg-navy-800/70 border border-sky-100/80 dark:border-slate-700/70">
                <p className="text-xl font-extrabold text-ocean-950 dark:text-white tabular-nums">
                  {rc.metric}
                </p>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                  {rc.metricLabel}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setPreviewTab(rc.key)}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Preview
                </Button>
                <Button
                  size="sm"
                  onClick={rc.onDownload}
                  disabled={downloading === rc.key}
                >
                  <Download className="w-3.5 h-3.5" />
                  {downloading === rc.key ? 'Saving…' : 'PDF'}
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Live Report Preview Table */}
      <Card padding="p-0" className="overflow-hidden">
        <div className="px-5 py-4 border-b border-sky-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-base font-extrabold text-ocean-950 dark:text-white">
              Report Data Preview — {scopeLabel}
            </h3>
            <div className="inline-flex rounded-xl bg-ocean-50 dark:bg-navy-800 border border-sky-100 dark:border-slate-700 p-0.5">
              {[
                { id: 'health', label: 'Health' },
                { id: 'oxygen', label: 'Oxygen' },
                { id: 'production', label: 'Production' },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setPreviewTab(t.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    previewTab === t.id
                      ? 'bg-white dark:bg-navy-900 text-ocean-700 dark:text-mint-300 shadow-sm'
                      : 'text-slate-500 hover:text-ocean-700'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button variant="secondary" size="sm" onClick={handleExportCSV}>
              <FileSpreadsheet className="w-3.5 h-3.5" /> Export CSV
            </Button>
            <Button
              size="sm"
              onClick={() => {
                if (previewTab === 'health')
                  runPdfDownload('health', downloadHealthReportPDF, 'Fish Health Report PDF');
                else if (previewTab === 'oxygen')
                  runPdfDownload('oxygen', downloadOxygenReportPDF, 'Oxygen Levels Report PDF');
                else
                  runPdfDownload('production', downloadProductionReportPDF, 'Fish Production Report PDF');
              }}
            >
              <Download className="w-3.5 h-3.5" /> Download PDF
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto">
          {previewTab === 'health' && (
            <table className="w-full text-sm">
              <thead className="bg-ocean-50/70 dark:bg-navy-800/70">
                <tr className="text-left text-[11px] uppercase tracking-wider text-ocean-800/80 dark:text-slate-400">
                  <th className="py-3 px-4 font-bold">Date</th>
                  <th className="py-3 px-3 font-bold">Pond</th>
                  <th className="py-3 px-3 font-bold">Disease</th>
                  <th className="py-3 px-3 font-bold">Category</th>
                  <th className="py-3 px-3 font-bold">Severity</th>
                  <th className="py-3 px-3 font-bold">Status</th>
                  <th className="py-3 px-4 font-bold">Symptoms</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-50 dark:divide-slate-800">
                {scopedHealth.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-xs text-slate-400">
                      No fish health records found for {scopeLabel}.
                    </td>
                  </tr>
                ) : (
                  scopedHealth.map((r) => {
                    const p = state.ponds.find((x) => x.id === r.pondId);
                    return (
                      <tr key={r.id} className="hover:bg-ocean-50/40 dark:hover:bg-navy-800/40">
                        <td className="py-3 px-4 whitespace-nowrap">{formatDate(r.dateObserved)}</td>
                        <td className="py-3 px-3 font-bold">{p?.code || '—'}</td>
                        <td className="py-3 px-3 font-semibold">{r.disease}</td>
                        <td className="py-3 px-3">{r.category}</td>
                        <td className="py-3 px-3">
                          <Badge variant={r.severity === 'critical' || r.severity === 'high' ? 'warning' : 'neutral'}>
                            {r.severity}
                          </Badge>
                        </td>
                        <td className="py-3 px-3">
                          <Badge variant={r.status === 'resolved' ? 'optimal' : r.status === 'active' ? 'critical' : 'warning'} dot>
                            {r.status}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-500">
                          {(r.symptoms || []).join(', ')}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}

          {previewTab === 'oxygen' && (
            <table className="w-full text-sm">
              <thead className="bg-ocean-50/70 dark:bg-navy-800/70">
                <tr className="text-left text-[11px] uppercase tracking-wider text-ocean-800/80 dark:text-slate-400">
                  <th className="py-3 px-4 font-bold">Pond</th>
                  <th className="py-3 px-3 font-bold">Species</th>
                  <th className="py-3 px-3 font-bold">DO (mg/L)</th>
                  <th className="py-3 px-3 font-bold">Temp (°C)</th>
                  <th className="py-3 px-3 font-bold">pH</th>
                  <th className="py-3 px-3 font-bold">Ammonia</th>
                  <th className="py-3 px-4 font-bold text-right">Condition</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-50 dark:divide-slate-800">
                {scopedActivePonds.map((p) => (
                  <tr key={p.id} className="hover:bg-ocean-50/40 dark:hover:bg-navy-800/40">
                    <td className="py-3 px-4 font-bold">
                      {p.code} — {p.name}
                    </td>
                    <td className="py-3 px-3">{p.species}</td>
                    <td className="py-3 px-3 font-extrabold tabular-nums">
                      {p.waterParams.dissolvedOxygen.toFixed(1)}
                    </td>
                    <td className="py-3 px-3 tabular-nums">{p.waterParams.temperature}°C</td>
                    <td className="py-3 px-3 tabular-nums">{p.waterParams.ph}</td>
                    <td className="py-3 px-3 tabular-nums">{p.waterParams.ammonia} mg/L</td>
                    <td className="py-3 px-4 text-right">
                      <OxygenStatusIndicator
                        value={p.waterParams.dissolvedOxygen}
                        thresholds={th}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {previewTab === 'production' && (
            <table className="w-full text-sm">
              <thead className="bg-ocean-50/70 dark:bg-navy-800/70">
                <tr className="text-left text-[11px] uppercase tracking-wider text-ocean-800/80 dark:text-slate-400">
                  <th className="py-3 px-4 font-bold">Pond</th>
                  <th className="py-3 px-3 font-bold">Species</th>
                  <th className="py-3 px-3 font-bold">Population</th>
                  <th className="py-3 px-3 font-bold">Avg Wt</th>
                  <th className="py-3 px-3 font-bold">Biomass</th>
                  <th className="py-3 px-3 font-bold">Survival</th>
                  <th className="py-3 px-4 font-bold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-50 dark:divide-slate-800">
                {scopedPonds.map((p) => (
                  <tr key={p.id} className="hover:bg-ocean-50/40 dark:hover:bg-navy-800/40">
                    <td className="py-3 px-4 font-bold">
                      {p.code} — {p.name}
                    </td>
                    <td className="py-3 px-3">{p.species}</td>
                    <td className="py-3 px-3 tabular-nums">{formatNumber(p.fishCount)}</td>
                    <td className="py-3 px-3 tabular-nums">{p.avgWeightG} g</td>
                    <td className="py-3 px-3 tabular-nums font-bold">{formatWeight(p.biomassKg)}</td>
                    <td className="py-3 px-3 tabular-nums">{p.survivalRate}%</td>
                    <td className="py-3 px-4 text-right">
                      <Badge variant={p.status} dot>
                        {p.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>
    </div>
  );
}
