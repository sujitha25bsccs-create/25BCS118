import { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  DollarSign,
  Download,
  Fish,
  Printer,
  Receipt,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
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
import { Badge } from '../components/ui/Badge';
import { selectClass } from '../components/ui/FormField';
import {
  exportToCSV,
  formatCurrency,
  formatWeight,
} from '../utils/formatters';

const DEFAULT_PRICE_MAP = {
  'Nile Tilapia': 4.3,
  'Vannamei Shrimp': 12.2,
  'Asian Sea Bass': 9.5,
  'Channel Catfish': 4.8,
  'Rainbow Trout': 8.6,
  'Atlantic Salmon': 13.5,
};

const EXPENSE_COLORS = {
  Feed: '#027bbd',
  Electricity: '#f59e0b',
  Medicines: '#22c567',
  Maintenance: '#35b7f1',
};

export function ProfitLoss() {
  const { state, notify } = useFarm();
  const isDark = state.settings.theme === 'dark';
  const currency = state.settings.currency;
  const costs = state.farmCosts || [];
  const harvests = state.harvests || [];
  const lots = state.fishStockLots || [];

  const [period, setPeriod] = useState('all'); // 'all' | '3m' | '6m' | YYYY-MM

  // Available months from both harvests & costs
  const monthKeys = useMemo(() => {
    const set = new Set();
    harvests.forEach((h) => h.date && set.add(h.date.slice(0, 7)));
    costs.forEach((c) => c.date && set.add(c.date.slice(0, 7)));
    return [...set].sort();
  }, [harvests, costs]);

  const activeMonths = useMemo(() => {
    if (period === '3m') return monthKeys.slice(-3);
    if (period === '6m') return monthKeys.slice(-6);
    if (period === 'all') return monthKeys;
    return [period];
  }, [monthKeys, period]);

  const filteredHarvests = useMemo(
    () => harvests.filter((h) => activeMonths.includes(h.date?.slice(0, 7))),
    [harvests, activeMonths]
  );

  const filteredCosts = useMemo(
    () => costs.filter((c) => activeMonths.includes(c.date?.slice(0, 7))),
    [costs, activeMonths]
  );

  // Market price lookup for standing biomass valuation
  const priceMap = useMemo(() => {
    const map = { ...DEFAULT_PRICE_MAP };
    lots.forEach((l) => {
      if (l.marketPricePerKg > 0) map[l.species] = l.marketPricePerKg;
    });
    return map;
  }, [lots]);

  // Core P&L calculations
  const pnl = useMemo(() => {
    const sales = filteredHarvests.reduce((s, h) => s + Number(h.revenue || 0), 0);
    const harvestedKg = filteredHarvests.reduce((s, h) => s + Number(h.weightKg || 0), 0);
    const expenses = filteredCosts.reduce((s, c) => s + Number(c.amount || 0), 0);
    const netProfit = sales - expenses;
    const marginPct = sales > 0 ? Number(((netProfit / sales) * 100).toFixed(1)) : 0;

    const expenseByCat = { Feed: 0, Electricity: 0, Medicines: 0, Maintenance: 0 };
    filteredCosts.forEach((c) => {
      if (expenseByCat[c.category] !== undefined) {
        expenseByCat[c.category] += Number(c.amount || 0);
      }
    });

    const salesBySpeciesMap = {};
    filteredHarvests.forEach((h) => {
      salesBySpeciesMap[h.species] = (salesBySpeciesMap[h.species] || 0) + Number(h.revenue || 0);
    });
    const salesBySpecies = Object.entries(salesBySpeciesMap)
      .map(([species, revenue]) => ({ species, revenue }))
      .sort((a, b) => b.revenue - a.revenue);

    // Unrealized standing stock estimate (live ponds)
    const standingBiomassKg = state.ponds.reduce((s, p) => s + (p.biomassKg || 0), 0);
    const standingStockValue = Math.round(
      state.ponds.reduce((s, p) => s + (p.biomassKg || 0) * (priceMap[p.species] || 5.0), 0)
    );
    const estTotalProfit = netProfit + standingStockValue;

    return {
      sales,
      harvestedKg,
      expenses,
      netProfit,
      marginPct,
      expenseByCat,
      salesBySpecies,
      standingBiomassKg,
      standingStockValue,
      estTotalProfit,
    };
  }, [filteredHarvests, filteredCosts, state.ponds, priceMap]);

  // Monthly P&L series
  const monthlySeries = useMemo(() => {
    return activeMonths.map((m) => {
      const monthSales = harvests
        .filter((h) => h.date?.slice(0, 7) === m)
        .reduce((s, h) => s + Number(h.revenue || 0), 0);
      const monthExp = costs
        .filter((c) => c.date?.slice(0, 7) === m)
        .reduce((s, c) => s + Number(c.amount || 0), 0);
      const label = new Date(`${m}-01`).toLocaleDateString('en-US', {
        month: 'short',
        year: '2-digit',
      });
      return {
        month: label,
        Sales: monthSales,
        Expenses: monthExp,
        Profit: monthSales - monthExp,
      };
    });
  }, [activeMonths, harvests, costs]);

  const expenseDonut = useMemo(
    () =>
      Object.entries(pnl.expenseByCat)
        .map(([name, value]) => ({ name, value, color: EXPENSE_COLORS[name] }))
        .filter((d) => d.value > 0),
    [pnl.expenseByCat]
  );

  const handleExportCSV = () => {
    const rows = [
      { Section: 'Revenue', LineItem: 'Total Harvest Sales', Amount: pnl.sales },
      { Section: 'Expense', LineItem: 'Feed Costs', Amount: pnl.expenseByCat.Feed },
      { Section: 'Expense', LineItem: 'Electricity Costs', Amount: pnl.expenseByCat.Electricity },
      { Section: 'Expense', LineItem: 'Medicines Costs', Amount: pnl.expenseByCat.Medicines },
      { Section: 'Expense', LineItem: 'Maintenance Costs', Amount: pnl.expenseByCat.Maintenance },
      { Section: 'Expense', LineItem: 'Total Farming Expenses', Amount: pnl.expenses },
      { Section: 'Summary', LineItem: 'Realized Net Profit', Amount: pnl.netProfit },
      { Section: 'Projection', LineItem: 'Live Biomass Valuation', Amount: pnl.standingStockValue },
      { Section: 'Projection', LineItem: 'Estimated Total Profit', Amount: pnl.estTotalProfit },
    ];
    exportToCSV('aquaflow-profit-and-loss.csv', rows);
    notify('Exported Profit & Loss statement CSV', 'info');
  };

  const tooltipStyle = {
    backgroundColor: isDark ? '#082032' : '#ffffff',
    borderColor: isDark ? '#1e3a4d' : '#b9e5fc',
    borderRadius: '12px',
    fontSize: '12px',
  };

  return (
    <div className="space-y-6">
      {/* Executive P&L Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-hero-gradient text-white p-6 sm:p-7 shadow-soft">
        <div className="pointer-events-none absolute -top-24 -right-12 w-72 h-72 rounded-full bg-mint-300/20 blur-3xl" />
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-white/15 text-mint-200 border border-white/20">
              <DollarSign className="w-3.5 h-3.5" /> Financial Overview
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Profit &amp; Loss Dashboard
            </h2>
            <p className="text-sm text-sky-100/90">
              Compare realized <strong>harvest sales</strong> against{' '}
              <strong>farming expenses</strong> and project total profit including{' '}
              <strong>{formatWeight(pnl.standingBiomassKg)}</strong> of live standing stock.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <select
              className="px-3.5 py-2.5 rounded-xl text-xs font-bold bg-white/15 text-white border border-white/25 backdrop-blur-sm focus:outline-none"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
            >
              <option value="all" className="text-ocean-950">All Time</option>
              <option value="3m" className="text-ocean-950">Last 3 Months</option>
              <option value="6m" className="text-ocean-950">Last 6 Months</option>
              {[...monthKeys].reverse().map((m) => (
                <option key={m} value={m} className="text-ocean-950">
                  {new Date(`${m}-01`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                </option>
              ))}
            </select>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs border border-white/25 transition-all"
            >
              <Printer className="w-3.5 h-3.5" /> Print P&amp;L
            </button>
            <button
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-mint-400 hover:bg-mint-300 text-ocean-950 font-bold text-xs shadow-mint transition-all"
            >
              <Download className="w-4 h-4" /> Export CSV
            </button>
          </div>
        </div>
      </div>

      {/* 4 Core P&L KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Harvest Sales"
          value={formatCurrency(pnl.sales, currency)}
          subtitle={`${formatWeight(pnl.harvestedKg)} sold`}
          icon={TrendingUp}
          tone="aqua"
        />
        <StatCard
          title="Farming Expenses"
          value={formatCurrency(pnl.expenses, currency)}
          subtitle={`${filteredCosts.length} expense entries`}
          icon={Receipt}
          tone="amber"
        />
        <StatCard
          title="Realized Net Profit"
          value={formatCurrency(pnl.netProfit, currency)}
          trend={`${pnl.marginPct}% margin`}
          trendUp={pnl.netProfit >= 0}
          subtitle="Sales minus expenses"
          icon={DollarSign}
          tone={pnl.netProfit >= 0 ? 'emerald' : 'rose'}
        />
        <StatCard
          title="Est. Total Profit"
          value={formatCurrency(pnl.estTotalProfit, currency)}
          trend="Incl. live stock"
          trendUp={pnl.estTotalProfit >= 0}
          subtitle={`+${formatCurrency(pnl.standingStockValue, currency)} biomass`}
          icon={Fish}
          tone="indigo"
        />
      </div>

      {/* Composed Monthly Sales vs Expenses vs Profit */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-base font-extrabold text-ocean-950 dark:text-white">
              Monthly Sales, Expenses &amp; Net Profit
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ocean blue = Sales · Amber = Farming Expenses · Light green line = Net Profit
            </p>
          </div>
          <Badge variant={pnl.netProfit >= 0 ? 'optimal' : 'critical'} dot>
            {pnl.netProfit >= 0 ? 'Profitable Period' : 'Net Loss Period'}
          </Badge>
        </div>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={monthlySeries} margin={{ top: 10, right: 16, left: -4, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e3a4d' : '#dff2fe'} vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatCurrency(v, currency)} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="Sales" fill="#027bbd" radius={[8, 8, 0, 0]} maxBarSize={42} />
              <Bar dataKey="Expenses" fill="#f59e0b" radius={[8, 8, 0, 0]} maxBarSize={42} />
              <Line
                type="monotone"
                dataKey="Profit"
                stroke="#22c567"
                strokeWidth={3}
                dot={{ r: 4, fill: '#22c567', stroke: '#ffffff', strokeWidth: 2 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Secondary Charts: Sales by Species + Expense Breakdown Donut */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <Card>
          <h3 className="text-base font-extrabold text-ocean-950 dark:text-white mb-0.5">
            Sales Revenue by Species
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Realized harvest revenue contribution ({currency})
          </p>
          <div className="h-60">
            {pnl.salesBySpecies.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No harvest sales recorded in the selected period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={pnl.salesBySpecies} margin={{ top: 8, right: 16, left: -4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e3a4d' : '#dff2fe'} vertical={false} />
                  <XAxis dataKey="species" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v) => [formatCurrency(v, currency), 'Sales']} />
                  <Bar dataKey="revenue" fill="#027bbd" radius={[10, 10, 0, 0]} maxBarSize={56} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card>
          <h3 className="text-base font-extrabold text-ocean-950 dark:text-white mb-0.5">
            Farming Expense Breakdown
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
            Feed, Electricity, Medicines &amp; Maintenance share
          </p>
          <div className="h-48">
            {expenseDonut.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No expenses recorded in the selected period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={expenseDonut}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={72}
                    paddingAngle={4}
                  >
                    {expenseDonut.map((d) => (
                      <Cell key={d.name} fill={d.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatCurrency(v, currency)} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-xs font-semibold">
            {expenseDonut.map((d) => (
              <span key={d.name} className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                {d.name}: {formatCurrency(d.value, currency)}
              </span>
            ))}
          </div>
        </Card>
      </div>

      {/* Formal Profit & Loss Statement */}
      <Card padding="p-0" className="overflow-hidden">
        <div className="px-6 py-4 border-b border-sky-100 dark:border-slate-800 flex items-center justify-between flex-wrap gap-2">
          <div>
            <h3 className="text-base font-extrabold text-ocean-950 dark:text-white">
              Profit &amp; Loss Statement Summary
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {state.settings.farmName} ·{' '}
              {period === 'all'
                ? 'All recorded periods'
                : period === '3m'
                  ? 'Last 3 months'
                  : period === '6m'
                    ? 'Last 6 months'
                    : period}
            </p>
          </div>
          <select
            className={`${selectClass} w-auto py-1.5 text-xs font-semibold`}
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          >
            <option value="all">All Time</option>
            <option value="3m">Last 3 Months</option>
            <option value="6m">Last 6 Months</option>
          </select>
        </div>

        <div className="p-6 space-y-4 text-sm">
          {/* Revenue */}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-ocean-700 dark:text-sky-300 mb-2">
              Revenue (Sales)
            </p>
            <div className="flex items-center justify-between py-2 border-b border-sky-50 dark:border-slate-800">
              <span className="text-slate-700 dark:text-slate-200">
                Fish &amp; Shrimp Harvest Sales ({formatWeight(pnl.harvestedKg)})
              </span>
              <span className="font-bold tabular-nums text-ocean-950 dark:text-white">
                {formatCurrency(pnl.sales, currency)}
              </span>
            </div>
            <div className="flex items-center justify-between py-2 font-extrabold text-ocean-950 dark:text-white">
              <span>Total Sales Revenue</span>
              <span className="tabular-nums text-ocean-700 dark:text-sky-300">
                {formatCurrency(pnl.sales, currency)}
              </span>
            </div>
          </div>

          {/* Operating Expenses */}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 mb-2">
              Farming Expenses
            </p>
            {['Feed', 'Electricity', 'Medicines', 'Maintenance'].map((cat) => (
              <div
                key={cat}
                className="flex items-center justify-between py-2 border-b border-sky-50 dark:border-slate-800"
              >
                <span className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-200">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: EXPENSE_COLORS[cat] }}
                  />
                  {cat} Costs
                </span>
                <span className="font-semibold tabular-nums">
                  {formatCurrency(pnl.expenseByCat[cat], currency)}
                </span>
              </div>
            ))}
            <div className="flex items-center justify-between py-2 font-extrabold text-ocean-950 dark:text-white">
              <span>Total Farming Expenses</span>
              <span className="tabular-nums text-amber-700 dark:text-amber-300">
                −{formatCurrency(pnl.expenses, currency)}
              </span>
            </div>
          </div>

          {/* Realized Net Profit */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-ocean-50 to-mint-50 dark:from-ocean-950/60 dark:to-mint-900/25 border border-mint-200/80 dark:border-ocean-800 flex items-center justify-between flex-wrap gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-ocean-800 dark:text-mint-200">
                Realized Net Profit
              </p>
              <p className="text-[11px] text-slate-500">Operating margin: {pnl.marginPct}%</p>
            </div>
            <span
              className={`inline-flex items-center gap-1 text-2xl font-extrabold tabular-nums ${
                pnl.netProfit >= 0
                  ? 'text-mint-700 dark:text-mint-300'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {pnl.netProfit >= 0 ? (
                <ArrowUpRight className="w-6 h-6" />
              ) : (
                <ArrowDownRight className="w-6 h-6" />
              )}
              {formatCurrency(pnl.netProfit, currency)}
            </span>
          </div>

          {/* Standing Biomass Valuation */}
          <div className="pt-2 space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-mint-700 dark:text-mint-300">
              Projected Stock Valuation (Unrealized)
            </p>
            <div className="flex items-center justify-between py-2 border-b border-sky-50 dark:border-slate-800">
              <span className="text-slate-700 dark:text-slate-200">
                Est. Value of Live Standing Biomass ({formatWeight(pnl.standingBiomassKg)})
              </span>
              <span className="font-bold tabular-nums text-mint-700 dark:text-mint-300">
                +{formatCurrency(pnl.standingStockValue, currency)}
              </span>
            </div>
            <div className="flex items-center justify-between py-2 text-base font-extrabold text-ocean-950 dark:text-white">
              <span>Estimated Total Profit (incl. Live Stock)</span>
              <span className="tabular-nums text-ocean-700 dark:text-mint-300">
                {formatCurrency(pnl.estTotalProfit, currency)}
              </span>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
