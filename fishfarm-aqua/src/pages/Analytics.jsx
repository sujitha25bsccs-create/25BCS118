import { useMemo } from 'react';
import { Download } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useFarm } from '../context/FarmContext';
import { Card } from '../components/ui/Card';
import { StatCard } from '../components/ui/StatCard';
import { Button } from '../components/ui/Button';
import { exportToCSV, formatCurrency, formatWeight } from '../utils/formatters';

const PIE_COLORS = ['#027bbd', '#22c567', '#35b7f1', '#86efb2', '#036299', '#16a352'];

export function Analytics() {
  const { state, notify } = useFarm();
  const isDark = state.settings.theme === 'dark';

  const financials = useMemo(() => {
    const rev = state.monthlyTrend.reduce((s, m) => s + m.revenue, 0);
    const cost = state.monthlyTrend.reduce((s, m) => s + m.cost, 0);
    const profit = rev - cost;
    const margin = rev > 0 ? ((profit / rev) * 100).toFixed(1) : '0.0';
    return { rev, cost, profit, margin };
  }, [state.monthlyTrend]);

  const biomassBySpecies = useMemo(() => {
    const map = {};
    state.ponds.forEach((p) => {
      if (p.biomassKg > 0) map[p.species] = (map[p.species] || 0) + p.biomassKg;
    });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [state.ponds]);

  const pondComparison = useMemo(() => {
    return state.ponds
      .filter((p) => p.biomassKg > 0)
      .map((p) => ({
        name: p.code,
        biomass: p.biomassKg,
        survival: p.survivalRate,
      }));
  }, [state.ponds]);

  const handleExportSummary = () => {
    const rows = state.monthlyTrend.map((m) => ({
      Month: m.month,
      Biomass_Tonnes: m.biomass,
      Revenue: m.revenue,
      OperatingCost: m.cost,
      Profit: m.revenue - m.cost,
    }));
    exportToCSV('aquaflow-financial-summary.csv', rows);
    notify('Exported analytics summary CSV', 'info');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          6-month financial performance, biomass distribution, and pond productivity.
        </p>
        <Button variant="secondary" onClick={handleExportSummary}>
          <Download className="w-4 h-4" /> Export Summary CSV
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="6-Month Revenue"
          value={formatCurrency(financials.rev, state.settings.currency)}
          trend="+14.8%"
          trendUp
          tone="aqua"
        />
        <StatCard
          title="Operating Cost"
          value={formatCurrency(financials.cost, state.settings.currency)}
          subtitle="Feed, power & labor"
          tone="amber"
        />
        <StatCard
          title="Net Profit"
          value={formatCurrency(financials.profit, state.settings.currency)}
          trend={`${financials.margin}% margin`}
          trendUp={financials.profit >= 0}
          tone="emerald"
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2">
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-1">
            Revenue vs Operating Cost
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Monthly comparison ({state.settings.currency})
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={state.monthlyTrend} margin={{ top: 5, right: 12, left: -6, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e3a4d' : '#e2e8f0'} vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: isDark ? '#94a3b8' : '#64748b' }} />
                <YAxis tick={{ fontSize: 12, fill: isDark ? '#94a3b8' : '#64748b' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#0d1f2d' : '#ffffff',
                    borderColor: isDark ? '#1e3a4d' : '#e2e8f0',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                  formatter={(v) => formatCurrency(v, state.settings.currency)}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="revenue" name="Revenue" fill="#027bbd" radius={[8, 8, 0, 0]} />
                <Bar dataKey="cost" name="Cost" fill="#86efb2" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-1">
            Biomass by Species
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Active stock distribution (kg)
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={biomassBySpecies}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="45%"
                  innerRadius={52}
                  outerRadius={84}
                  paddingAngle={3}
                >
                  {biomassBySpecies.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#0d1f2d' : '#ffffff',
                    borderColor: isDark ? '#1e3a4d' : '#e2e8f0',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                  formatter={(v) => formatWeight(v)}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card>
        <h2 className="text-base font-bold text-slate-900 dark:text-white mb-1">
          Pond Biomass Comparison
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          Current standing biomass across stocked production units (kg)
        </p>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={pondComparison} margin={{ top: 5, right: 16, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e3a4d' : '#e2e8f0'} vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: isDark ? '#94a3b8' : '#64748b' }} />
              <YAxis tick={{ fontSize: 12, fill: isDark ? '#94a3b8' : '#64748b' }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: isDark ? '#0d1f2d' : '#ffffff',
                  borderColor: isDark ? '#1e3a4d' : '#e2e8f0',
                  borderRadius: '12px',
                  fontSize: '12px',
                }}
                formatter={(v, name) => [name === 'biomass' ? formatWeight(v) : `${v}%`, name]}
              />
              <Bar dataKey="biomass" name="Biomass" fill="#22c567" radius={[10, 10, 0, 0]} maxBarSize={56} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}
