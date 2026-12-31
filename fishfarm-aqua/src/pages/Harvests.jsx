import { useMemo, useState } from 'react';
import {
  DollarSign,
  Download,
  Edit2,
  Pill,
  Plus,
  Receipt,
  Scale,
  Trash2,
  TrendingUp,
  UtensilsCrossed,
  Wrench,
  Zap,
} from 'lucide-react';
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
import { SPECIES_OPTIONS } from '../data/seedData';
import { Card } from '../components/ui/Card';
import { StatCard } from '../components/ui/StatCard';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { SearchInput } from '../components/ui/SearchInput';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { FormField, inputClass, selectClass } from '../components/ui/FormField';
import {
  exportToCSV,
  formatCurrency,
  formatDate,
  formatWeight,
  generateId,
} from '../utils/formatters';

const COST_CATEGORIES = [
  { key: 'Feed', label: 'Feed', icon: UtensilsCrossed, color: '#027bbd', badge: 'active' },
  { key: 'Electricity', label: 'Electricity', icon: Zap, color: '#f59e0b', badge: 'warning' },
  { key: 'Medicines', label: 'Medicines', icon: Pill, color: '#22c567', badge: 'optimal' },
  { key: 'Maintenance', label: 'Maintenance', icon: Wrench, color: '#35b7f1', badge: 'info' },
];

const EMPTY_COST_FORM = {
  date: new Date().toISOString().slice(0, 10),
  category: 'Feed',
  pondId: '',
  description: '',
  amount: '',
  vendor: '',
  note: '',
};

export function Harvests() {
  const { state, dispatch, notify } = useFarm();
  const isDark = state.settings.theme === 'dark';
  const currency = state.settings.currency;
  const costs = state.farmCosts || [];

  const [activeTab, setActiveTab] = useState('costs'); // 'harvests' | 'costs'

  // Harvest modal
  const [harvestModalOpen, setHarvestModalOpen] = useState(false);
  const [deleteHarvestTarget, setDeleteHarvestTarget] = useState(null);
  const [harvestForm, setHarvestForm] = useState({
    pondId: state.ponds[0]?.id || '',
    species: state.ponds[0]?.species || SPECIES_OPTIONS[0],
    date: new Date().toISOString().slice(0, 10),
    weightKg: 800,
    avgWeightG: 500,
    pricePerKg: 5.2,
    buyer: '',
    grade: 'A',
  });

  // Cost filters & modal
  const [costCategoryFilter, setCostCategoryFilter] = useState('All');
  const [costPondFilter, setCostPondFilter] = useState('all');
  const [costSearch, setCostSearch] = useState('');
  const [costModalOpen, setCostModalOpen] = useState(false);
  const [editingCost, setEditingCost] = useState(null);
  const [costForm, setCostForm] = useState(EMPTY_COST_FORM);
  const [deleteCostTarget, setDeleteCostTarget] = useState(null);

  // Profitability Totals
  const totals = useMemo(() => {
    const harvestWeight = state.harvests.reduce((s, h) => s + h.weightKg, 0);
    const revenue = state.harvests.reduce((s, h) => s + h.revenue, 0);
    const totalCost = costs.reduce((s, c) => s + Number(c.amount || 0), 0);
    const netProfit = revenue - totalCost;
    const marginPct = revenue > 0 ? ((netProfit / revenue) * 100).toFixed(1) : '0.0';
    const costPerKg = harvestWeight > 0 ? totalCost / harvestWeight : 0;

    const byCat = { Feed: 0, Electricity: 0, Medicines: 0, Maintenance: 0 };
    costs.forEach((c) => {
      if (byCat[c.category] !== undefined) byCat[c.category] += Number(c.amount || 0);
    });

    return { harvestWeight, revenue, totalCost, netProfit, marginPct, costPerKg, byCat };
  }, [state.harvests, costs]);

  const bySpeciesChart = useMemo(() => {
    const map = {};
    state.harvests.forEach((h) => {
      map[h.species] = (map[h.species] || 0) + h.revenue;
    });
    return Object.entries(map).map(([species, revenue]) => ({ species, revenue }));
  }, [state.harvests]);

  const costDonutData = useMemo(() => {
    return COST_CATEGORIES.map((cat) => ({
      name: cat.label,
      value: totals.byCat[cat.key] || 0,
      color: cat.color,
    })).filter((d) => d.value > 0);
  }, [totals.byCat]);

  const monthlyCostStacked = useMemo(() => {
    const map = {};
    costs.forEach((c) => {
      const m = c.date ? c.date.slice(0, 7) : 'Other';
      if (!map[m]) {
        const label = c.date
          ? new Date(`${m}-01`).toLocaleDateString('en-US', { month: 'short', year: '2-digit' })
          : m;
        map[m] = { key: m, month: label, Feed: 0, Electricity: 0, Medicines: 0, Maintenance: 0 };
      }
      if (map[m][c.category] !== undefined) {
        map[m][c.category] += Number(c.amount || 0);
      }
    });
    return Object.values(map).sort((a, b) => a.key.localeCompare(b.key));
  }, [costs]);

  const filteredCosts = useMemo(() => {
    const q = costSearch.toLowerCase();
    return [...costs]
      .filter((c) => costCategoryFilter === 'All' || c.category === costCategoryFilter)
      .filter((c) => costPondFilter === 'all' || (costPondFilter === 'general' ? !c.pondId : c.pondId === costPondFilter))
      .filter((c) => {
        if (!q) return true;
        return (
          (c.description || '').toLowerCase().includes(q) ||
          (c.vendor || '').toLowerCase().includes(q) ||
          (c.category || '').toLowerCase().includes(q) ||
          (c.note || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [costs, costCategoryFilter, costPondFilter, costSearch]);

  const filteredCostTotal = useMemo(
    () => filteredCosts.reduce((s, c) => s + Number(c.amount || 0), 0),
    [filteredCosts]
  );

  // Handlers — Harvest
  const handleSaveHarvest = (e) => {
    e.preventDefault();
    const weightKg = Number(harvestForm.weightKg) || 0;
    const pricePerKg = Number(harvestForm.pricePerKg) || 0;
    const revenue = Math.round(weightKg * pricePerKg);

    dispatch({
      type: 'ADD_HARVEST',
      payload: {
        id: generateId('hrv'),
        pondId: harvestForm.pondId,
        species: harvestForm.species,
        date: harvestForm.date,
        weightKg,
        avgWeightG: Number(harvestForm.avgWeightG) || 0,
        pricePerKg,
        revenue,
        buyer: harvestForm.buyer.trim() || 'Direct Buyer',
        grade: harvestForm.grade,
      },
    });
    notify(`Logged harvest (${formatWeight(weightKg)}) — ${formatCurrency(revenue, currency)}`);
    setHarvestModalOpen(false);
  };

  // Handlers — Cost
  const openAddCost = (defaultCat = 'Feed') => {
    setEditingCost(null);
    setCostForm({ ...EMPTY_COST_FORM, category: defaultCat });
    setCostModalOpen(true);
  };

  const openEditCost = (cost) => {
    setEditingCost(cost);
    setCostForm({
      date: cost.date,
      category: cost.category,
      pondId: cost.pondId || '',
      description: cost.description,
      amount: String(cost.amount),
      vendor: cost.vendor || '',
      note: cost.note || '',
    });
    setCostModalOpen(true);
  };

  const handleSaveCost = (e) => {
    e.preventDefault();
    const amount = Number(costForm.amount);
    if (!costForm.description.trim() || !amount || amount <= 0) {
      notify('Enter a valid description and positive cost amount', 'error');
      return;
    }

    const payload = {
      date: costForm.date,
      category: costForm.category,
      pondId: costForm.pondId || null,
      description: costForm.description.trim(),
      amount: Number(amount.toFixed(2)),
      vendor: costForm.vendor.trim() || 'General Vendor',
      note: costForm.note.trim(),
    };

    if (editingCost) {
      dispatch({ type: 'UPDATE_FARM_COST', payload: { ...editingCost, ...payload } });
      notify(`Updated ${payload.category} cost entry`);
    } else {
      dispatch({ type: 'ADD_FARM_COST', payload: { id: generateId('cst'), ...payload } });
      notify(`Logged ${payload.category} cost (${formatCurrency(payload.amount, currency)})`);
    }
    setCostModalOpen(false);
    setEditingCost(null);
  };

  const handleExport = () => {
    if (activeTab === 'costs') {
      const rows = filteredCosts.map((c) => ({
        Date: c.date,
        Category: c.category,
        Pond: c.pondId ? state.ponds.find((p) => p.id === c.pondId)?.name || c.pondId : 'Farm-wide',
        Description: c.description,
        Amount: c.amount,
        Vendor: c.vendor,
        Note: c.note || '',
      }));
      exportToCSV('farm-operating-costs.csv', rows);
      notify('Exported operating costs CSV', 'info');
    } else {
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
    }
  };

  const tooltipStyle = {
    backgroundColor: isDark ? '#082032' : '#ffffff',
    borderColor: isDark ? '#1e3a4d' : '#b9e5fc',
    borderRadius: '12px',
    fontSize: '12px',
  };

  return (
    <div className="space-y-6">
      {/* Profitability Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-hero-gradient text-white p-6 sm:p-7 shadow-soft">
        <div className="pointer-events-none absolute -top-24 -right-12 w-72 h-72 rounded-full bg-mint-300/20 blur-3xl" />
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-white/15 text-mint-200 border border-white/20">
              <Scale className="w-3.5 h-3.5" /> Harvest &amp; Farm Economics
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Harvest &amp; Cost Management
            </h2>
            <p className="text-sm text-sky-100/90">
              Track harvest revenue alongside <strong>feed</strong>, <strong>electricity</strong>,{' '}
              <strong>medicines</strong>, and <strong>maintenance</strong> expenses for real net
              profit visibility.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="inline-flex rounded-xl bg-white/15 border border-white/25 p-1 backdrop-blur-sm">
              <button
                onClick={() => setActiveTab('harvests')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  activeTab === 'harvests'
                    ? 'bg-white text-ocean-900 shadow-sm'
                    : 'text-white/85 hover:text-white'
                }`}
              >
                Harvest Revenue
              </button>
              <button
                onClick={() => setActiveTab('costs')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  activeTab === 'costs'
                    ? 'bg-white text-ocean-900 shadow-sm'
                    : 'text-white/85 hover:text-white'
                }`}
              >
                Operating Costs
              </button>
            </div>
            <button
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs border border-white/25 transition-all"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
            <button
              onClick={() => (activeTab === 'costs' ? openAddCost() : setHarvestModalOpen(true))}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-mint-400 hover:bg-mint-300 text-ocean-950 font-bold text-xs shadow-mint transition-all"
            >
              <Plus className="w-4 h-4" /> {activeTab === 'costs' ? 'Log Expense' : 'Log Harvest'}
            </button>
          </div>
        </div>
      </div>

      {/* Top Profitability KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Harvest Revenue"
          value={formatCurrency(totals.revenue, currency)}
          subtitle={`${formatWeight(totals.harvestWeight)} harvested`}
          icon={TrendingUp}
          tone="aqua"
        />
        <StatCard
          title="Operating Costs"
          value={formatCurrency(totals.totalCost, currency)}
          subtitle={`${costs.length} logged expenses`}
          icon={Receipt}
          tone="amber"
        />
        <StatCard
          title="Net Profit"
          value={formatCurrency(totals.netProfit, currency)}
          trend={`${totals.marginPct}% margin`}
          trendUp={totals.netProfit >= 0}
          subtitle="Revenue minus all costs"
          icon={DollarSign}
          tone={totals.netProfit >= 0 ? 'emerald' : 'rose'}
        />
        <StatCard
          title="Cost / kg Harvested"
          value={formatCurrency(totals.costPerKg, currency)}
          subtitle="Production unit cost"
          icon={Scale}
          tone="indigo"
        />
      </div>

      {activeTab === 'costs' ? (
        <div className="space-y-6">
          {/* 4 Cost Category Spotlight Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {COST_CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const amount = totals.byCat[cat.key] || 0;
              const pct = totals.totalCost > 0 ? Math.round((amount / totals.totalCost) * 100) : 0;
              const active = costCategoryFilter === cat.key;
              return (
                <button
                  key={cat.key}
                  onClick={() => setCostCategoryFilter(active ? 'All' : cat.key)}
                  className={`text-left rounded-3xl p-5 bg-white/95 dark:bg-navy-900 border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-soft ${
                    active
                      ? 'border-ocean-500 ring-2 ring-ocean-400/25 shadow-soft'
                      : 'border-sky-100/90 dark:border-slate-800 shadow-card'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div
                      className="w-10 h-10 rounded-2xl text-white flex items-center justify-center shadow-sm"
                      style={{ backgroundColor: cat.color }}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <Badge variant={cat.badge}>{pct}% share</Badge>
                  </div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-ocean-700/70 dark:text-sky-300">
                    {cat.label} Costs
                  </p>
                  <p className="text-2xl font-extrabold text-ocean-950 dark:text-white mt-1 tabular-nums">
                    {formatCurrency(amount, currency)}
                  </p>
                  <div className="h-1.5 rounded-full bg-ocean-50 dark:bg-navy-800 mt-3 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: cat.color }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Cost Charts */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <Card className="xl:col-span-2">
              <h3 className="text-base font-extrabold text-ocean-950 dark:text-white mb-0.5">
                Monthly Operating Costs Breakdown
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Feed, Electricity, Medicines, and Maintenance expenditure by month
              </p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyCostStacked} margin={{ top: 8, right: 16, left: -6, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e3a4d' : '#dff2fe'} vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatCurrency(v, currency)} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="Feed" stackId="a" fill="#027bbd" />
                    <Bar dataKey="Electricity" stackId="a" fill="#f59e0b" />
                    <Bar dataKey="Medicines" stackId="a" fill="#22c567" />
                    <Bar dataKey="Maintenance" stackId="a" fill="#35b7f1" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card>
              <h3 className="text-base font-extrabold text-ocean-950 dark:text-white mb-0.5">
                Cost Share Distribution
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                Total spend proportion
              </p>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={costDonutData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={72}
                      paddingAngle={4}
                    >
                      {costDonutData.map((d) => (
                        <Cell key={d.name} fill={d.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatCurrency(v, currency)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap justify-center gap-x-3 gap-y-1.5 text-[11px] font-semibold">
                {costDonutData.map((d) => (
                  <span key={d.name} className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                    {d.name}
                  </span>
                ))}
              </div>
            </Card>
          </div>

          {/* Operating Costs Table */}
          <Card padding="p-0" className="overflow-hidden">
            <div className="px-5 py-4 border-b border-sky-100 dark:border-slate-800 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="text-base font-extrabold text-ocean-950 dark:text-white">
                  Operating Cost Ledger
                </h3>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-ocean-50 text-ocean-800 dark:bg-navy-800 dark:text-mint-300 tabular-nums">
                  Filtered Total: {formatCurrency(filteredCostTotal, currency)} ({filteredCosts.length})
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <SearchInput
                  value={costSearch}
                  onChange={setCostSearch}
                  placeholder="Search description, vendor..."
                  className="w-full sm:w-52"
                />
                <select
                  className={`${selectClass} w-auto py-2 text-xs`}
                  value={costCategoryFilter}
                  onChange={(e) => setCostCategoryFilter(e.target.value)}
                >
                  <option value="All">All Categories</option>
                  {COST_CATEGORIES.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <select
                  className={`${selectClass} w-auto py-2 text-xs`}
                  value={costPondFilter}
                  onChange={(e) => setCostPondFilter(e.target.value)}
                >
                  <option value="all">All Ponds</option>
                  <option value="general">Farm-wide</option>
                  {state.ponds.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code}
                    </option>
                  ))}
                </select>
                <Button size="sm" onClick={() => openAddCost()}>
                  <Plus className="w-3.5 h-3.5" /> Add Cost
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-ocean-50/70 dark:bg-navy-800/70">
                  <tr className="text-left text-[11px] uppercase tracking-wider text-ocean-800/80 dark:text-slate-400">
                    <th className="py-3 px-4 font-bold">Date</th>
                    <th className="py-3 px-3 font-bold">Category</th>
                    <th className="py-3 px-3 font-bold">Description</th>
                    <th className="py-3 px-3 font-bold">Pond</th>
                    <th className="py-3 px-3 font-bold">Vendor</th>
                    <th className="py-3 px-3 font-bold">Amount</th>
                    <th className="py-3 px-4 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-50 dark:divide-slate-800">
                  {filteredCosts.map((c) => {
                    const cat = COST_CATEGORIES.find((x) => x.key === c.category) || COST_CATEGORIES[0];
                    const pond = c.pondId ? state.ponds.find((p) => p.id === c.pondId) : null;
                    return (
                      <tr key={c.id} className="hover:bg-ocean-50/40 dark:hover:bg-navy-800/40">
                        <td className="py-3 px-4 whitespace-nowrap tabular-nums font-medium">
                          {formatDate(c.date)}
                        </td>
                        <td className="py-3 px-3">
                          <Badge variant={cat.badge} dot>
                            {cat.label}
                          </Badge>
                        </td>
                        <td className="py-3 px-3">
                          <p className="font-semibold text-ocean-950 dark:text-white">
                            {c.description}
                          </p>
                          {c.note && <p className="text-xs text-slate-400">{c.note}</p>}
                        </td>
                        <td className="py-3 px-3 font-semibold text-slate-600 dark:text-slate-300">
                          {pond ? pond.code : 'Farm-wide'}
                        </td>
                        <td className="py-3 px-3 text-slate-600 dark:text-slate-300">{c.vendor}</td>
                        <td className="py-3 px-3 tabular-nums font-extrabold text-ocean-900 dark:text-white">
                          {formatCurrency(c.amount, currency)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <Button variant="ghost" size="icon" onClick={() => openEditCost(c)}>
                            <Edit2 className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="hover:text-rose-600"
                            onClick={() => setDeleteCostTarget(c)}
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
        </div>
      ) : (
        <div className="space-y-6">
          {/* Revenue by Species Chart */}
          <Card>
            <div className="mb-4">
              <h3 className="text-base font-extrabold text-ocean-950 dark:text-white flex items-center gap-2">
                <Scale className="w-4 h-4 text-ocean-600" /> Harvest Revenue by Species
              </h3>
            </div>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={bySpeciesChart} margin={{ top: 5, right: 16, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e3a4d' : '#dff2fe'} vertical={false} />
                  <XAxis dataKey="species" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v) => [formatCurrency(v, currency), 'Revenue']} />
                  <Bar dataKey="revenue" fill="#027bbd" radius={[10, 10, 0, 0]} maxBarSize={56} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Harvest Table */}
          <Card padding="p-0" className="overflow-hidden">
            <div className="px-5 py-4 border-b border-sky-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-ocean-950 dark:text-white">
                Harvest Records ({state.harvests.length})
              </h3>
              <Button size="sm" onClick={() => setHarvestModalOpen(true)}>
                <Plus className="w-3.5 h-3.5" /> Log Harvest
              </Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-ocean-50/70 dark:bg-navy-800/70">
                  <tr className="text-left text-[11px] uppercase tracking-wider text-ocean-800/80 dark:text-slate-400">
                    <th className="py-3 px-4 font-bold">Date</th>
                    <th className="py-3 px-3 font-bold">Pond</th>
                    <th className="py-3 px-3 font-bold">Species</th>
                    <th className="py-3 px-3 font-bold">Weight</th>
                    <th className="py-3 px-3 font-bold">Price/kg</th>
                    <th className="py-3 px-3 font-bold">Revenue</th>
                    <th className="py-3 px-3 font-bold">Buyer</th>
                    <th className="py-3 px-3 font-bold">Grade</th>
                    <th className="py-3 px-4 font-bold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-50 dark:divide-slate-800">
                  {state.harvests.map((h) => {
                    const pond = state.ponds.find((p) => p.id === h.pondId);
                    return (
                      <tr key={h.id} className="hover:bg-ocean-50/40 dark:hover:bg-navy-800/40">
                        <td className="py-3 px-4 whitespace-nowrap tabular-nums">{formatDate(h.date)}</td>
                        <td className="py-3 px-3 font-bold">{pond?.code || '—'}</td>
                        <td className="py-3 px-3">{h.species}</td>
                        <td className="py-3 px-3 tabular-nums font-semibold">{formatWeight(h.weightKg)}</td>
                        <td className="py-3 px-3 tabular-nums">{formatCurrency(h.pricePerKg, currency)}</td>
                        <td className="py-3 px-3 tabular-nums font-bold text-mint-700 dark:text-mint-300">
                          {formatCurrency(h.revenue, currency)}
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
                            onClick={() => setDeleteHarvestTarget(h)}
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
        </div>
      )}

      {/* Add / Edit Operating Cost Modal */}
      <Modal
        isOpen={costModalOpen}
        onClose={() => {
          setCostModalOpen(false);
          setEditingCost(null);
        }}
        title={editingCost ? 'Edit Operating Cost' : 'Log Operating Cost'}
        subtitle="Track Feed, Electricity, Medicines, and Maintenance expenses for accurate profit reporting."
      >
        <form onSubmit={handleSaveCost} className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {COST_CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const active = costForm.category === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setCostForm({ ...costForm, category: cat.key })}
                  className={`flex flex-col items-center gap-1 p-2.5 rounded-xl border text-xs font-bold transition-all ${
                    active
                      ? 'border-ocean-500 bg-ocean-50 dark:bg-ocean-950/60 text-ocean-800 dark:text-mint-300 ring-2 ring-ocean-400/20'
                      : 'border-sky-100 dark:border-slate-700 text-slate-500 hover:border-ocean-300'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Date">
              <input
                type="date"
                className={inputClass}
                value={costForm.date}
                onChange={(e) => setCostForm({ ...costForm, date: e.target.value })}
                required
              />
            </FormField>
            <FormField label={`Amount (${currency}) *`}>
              <input
                type="number"
                min="0.01"
                step="0.01"
                className={inputClass}
                value={costForm.amount}
                onChange={(e) => setCostForm({ ...costForm, amount: e.target.value })}
                placeholder="0.00"
                required
              />
            </FormField>
          </div>

          <FormField label="Description *">
            <input
              className={inputClass}
              value={costForm.description}
              onChange={(e) => setCostForm({ ...costForm, description: e.target.value })}
              placeholder="e.g., Floating Grower 4mm (500 kg) or Monthly Aeration Bill"
              required
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Assigned Pond (optional)">
              <select
                className={selectClass}
                value={costForm.pondId}
                onChange={(e) => setCostForm({ ...costForm, pondId: e.target.value })}
              >
                <option value="">Farm-wide / Shared</option>
                {state.ponds.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Vendor / Supplier">
              <input
                className={inputClass}
                value={costForm.vendor}
                onChange={(e) => setCostForm({ ...costForm, vendor: e.target.value })}
                placeholder="e.g., AquaNutri Co."
              />
            </FormField>
          </div>

          <FormField label="Notes (optional)">
            <input
              className={inputClass}
              value={costForm.note}
              onChange={(e) => setCostForm({ ...costForm, note: e.target.value })}
              placeholder="Invoice reference or details..."
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() => {
                setCostModalOpen(false);
                setEditingCost(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit">{editingCost ? 'Save Changes' : 'Save Expense'}</Button>
          </div>
        </form>
      </Modal>

      {/* Log Harvest Modal */}
      <Modal
        isOpen={harvestModalOpen}
        onClose={() => setHarvestModalOpen(false)}
        title="Log New Harvest"
        subtitle="Revenue is automatically calculated from weight × price per kg."
      >
        <form onSubmit={handleSaveHarvest} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Source Pond">
              <select
                className={selectClass}
                value={harvestForm.pondId}
                onChange={(e) => {
                  const pond = state.ponds.find((p) => p.id === e.target.value);
                  setHarvestForm({
                    ...harvestForm,
                    pondId: e.target.value,
                    species: pond?.species || harvestForm.species,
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
                value={harvestForm.species}
                onChange={(e) => setHarvestForm({ ...harvestForm, species: e.target.value })}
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
            <FormField label="Date">
              <input
                type="date"
                className={inputClass}
                value={harvestForm.date}
                onChange={(e) => setHarvestForm({ ...harvestForm, date: e.target.value })}
                required
              />
            </FormField>
            <FormField label="Weight (kg)">
              <input
                type="number"
                min="1"
                className={inputClass}
                value={harvestForm.weightKg}
                onChange={(e) => setHarvestForm({ ...harvestForm, weightKg: e.target.value })}
                required
              />
            </FormField>
            <FormField label="Avg Wt (g)">
              <input
                type="number"
                min="1"
                className={inputClass}
                value={harvestForm.avgWeightG}
                onChange={(e) => setHarvestForm({ ...harvestForm, avgWeightG: e.target.value })}
              />
            </FormField>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField label={`Price / kg (${currency})`}>
              <input
                type="number"
                step="0.1"
                min="0"
                className={inputClass}
                value={harvestForm.pricePerKg}
                onChange={(e) => setHarvestForm({ ...harvestForm, pricePerKg: e.target.value })}
                required
              />
            </FormField>
            <FormField label="Grade">
              <select
                className={selectClass}
                value={harvestForm.grade}
                onChange={(e) => setHarvestForm({ ...harvestForm, grade: e.target.value })}
              >
                <option>Premium</option>
                <option>A</option>
                <option>B</option>
              </select>
            </FormField>
            <FormField label="Est. Revenue">
              <div className="px-3 py-2.5 text-sm font-bold rounded-xl bg-mint-50 dark:bg-mint-900/30 text-mint-800 dark:text-mint-300 tabular-nums border border-mint-200/80">
                {formatCurrency(
                  (Number(harvestForm.weightKg) || 0) * (Number(harvestForm.pricePerKg) || 0),
                  currency
                )}
              </div>
            </FormField>
          </div>
          <FormField label="Buyer / Distributor">
            <input
              className={inputClass}
              value={harvestForm.buyer}
              onChange={(e) => setHarvestForm({ ...harvestForm, buyer: e.target.value })}
              placeholder="e.g., Harbor Fresh Markets"
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setHarvestModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Harvest</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteHarvestTarget)}
        onClose={() => setDeleteHarvestTarget(null)}
        title="Delete harvest record?"
        message={`Remove the ${formatWeight(deleteHarvestTarget?.weightKg || 0)} harvest record from ${deleteHarvestTarget?.date}?`}
        confirmText="Delete"
        onConfirm={() => {
          dispatch({ type: 'DELETE_HARVEST', payload: deleteHarvestTarget.id });
          notify('Harvest record deleted', 'info');
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteCostTarget)}
        onClose={() => setDeleteCostTarget(null)}
        title="Delete expense record?"
        message={`Remove "${deleteCostTarget?.description}" (${formatCurrency(deleteCostTarget?.amount || 0, currency)})?`}
        confirmText="Delete"
        onConfirm={() => {
          dispatch({ type: 'DELETE_FARM_COST', payload: deleteCostTarget.id });
          notify('Operating cost deleted', 'info');
        }}
      />
    </div>
  );
}
