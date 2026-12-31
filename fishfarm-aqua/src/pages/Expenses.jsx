import { useMemo, useState } from 'react';
import {
  DollarSign,
  Download,
  Edit2,
  Pill,
  Plus,
  Printer,
  Receipt,
  SlidersHorizontal,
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
  generateId,
} from '../utils/formatters';

const CATEGORIES = [
  { key: 'Feed', label: 'Feed', icon: UtensilsCrossed, color: '#027bbd', badge: 'active', defaultBudget: 1500 },
  { key: 'Electricity', label: 'Electricity', icon: Zap, color: '#f59e0b', badge: 'warning', defaultBudget: 1100 },
  { key: 'Medicines', label: 'Medicines', icon: Pill, color: '#22c567', badge: 'optimal', defaultBudget: 450 },
  { key: 'Maintenance', label: 'Maintenance', icon: Wrench, color: '#35b7f1', badge: 'info', defaultBudget: 600 },
];

const EMPTY_FORM = {
  date: new Date().toISOString().slice(0, 10),
  category: 'Feed',
  pondId: '',
  description: '',
  amount: '',
  vendor: '',
  note: '',
};

export function Expenses() {
  const { state, dispatch, notify } = useFarm();
  const isDark = state.settings.theme === 'dark';
  const currency = state.settings.currency;
  const costs = state.farmCosts || [];

  const [categoryFilter, setCategoryFilter] = useState('All');
  const [pondFilter, setPondFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('all');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCost, setEditingCost] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const budgets = state.settings.expenseBudgets || {
    Feed: 1500,
    Electricity: 1100,
    Medicines: 450,
    Maintenance: 600,
  };
  const [budgetDraft, setBudgetDraft] = useState(budgets);

  // Available months from data
  const monthOptions = useMemo(() => {
    const set = new Set(costs.map((c) => c.date?.slice(0, 7)).filter(Boolean));
    return [...set].sort().reverse();
  }, [costs]);

  const latestMonth = monthOptions[0] || new Date().toISOString().slice(0, 7);

  // Summary metrics
  const summary = useMemo(() => {
    const total = costs.reduce((s, c) => s + Number(c.amount || 0), 0);
    const totalRevenue = state.harvests.reduce((s, h) => s + Number(h.revenue || 0), 0);
    const revPct = totalRevenue > 0 ? ((total / totalRevenue) * 100).toFixed(1) : '0.0';
    const avgMonthly = monthOptions.length > 0 ? total / monthOptions.length : total;

    const byCat = { Feed: 0, Electricity: 0, Medicines: 0, Maintenance: 0 };
    const countByCat = { Feed: 0, Electricity: 0, Medicines: 0, Maintenance: 0 };
    const currentMonthByCat = { Feed: 0, Electricity: 0, Medicines: 0, Maintenance: 0 };

    costs.forEach((c) => {
      if (byCat[c.category] !== undefined) {
        byCat[c.category] += Number(c.amount || 0);
        countByCat[c.category] += 1;
        if (c.date?.slice(0, 7) === latestMonth) {
          currentMonthByCat[c.category] += Number(c.amount || 0);
        }
      }
    });

    const topCat = CATEGORIES.reduce(
      (best, cur) => (byCat[cur.key] > byCat[best.key] ? cur : best),
      CATEGORIES[0]
    );

    return { total, totalRevenue, revPct, avgMonthly, byCat, countByCat, currentMonthByCat, topCat };
  }, [costs, state.harvests, monthOptions.length, latestMonth]);

  // Charts
  const monthlyStacked = useMemo(() => {
    const map = {};
    costs.forEach((c) => {
      const m = c.date?.slice(0, 7) || 'Other';
      if (!map[m]) {
        const label =
          m !== 'Other'
            ? new Date(`${m}-01`).toLocaleDateString('en-US', { month: 'short', year: '2-digit' })
            : m;
        map[m] = { key: m, month: label, Feed: 0, Electricity: 0, Medicines: 0, Maintenance: 0 };
      }
      if (map[m][c.category] !== undefined) map[m][c.category] += Number(c.amount || 0);
    });
    return Object.values(map).sort((a, b) => a.key.localeCompare(b.key));
  }, [costs]);

  const donutData = useMemo(() => {
    return CATEGORIES.map((c) => ({
      name: c.label,
      value: summary.byCat[c.key] || 0,
      color: c.color,
    })).filter((d) => d.value > 0);
  }, [summary.byCat]);

  const filteredCosts = useMemo(() => {
    const q = search.toLowerCase();
    return [...costs]
      .filter((c) => categoryFilter === 'All' || c.category === categoryFilter)
      .filter((c) => monthFilter === 'all' || c.date?.slice(0, 7) === monthFilter)
      .filter((c) =>
        pondFilter === 'all'
          ? true
          : pondFilter === 'general'
            ? !c.pondId
            : c.pondId === pondFilter
      )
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
  }, [costs, categoryFilter, monthFilter, pondFilter, search]);

  const filteredTotal = useMemo(
    () => filteredCosts.reduce((s, c) => s + Number(c.amount || 0), 0),
    [filteredCosts]
  );

  const openAdd = (defaultCat = 'Feed') => {
    setEditingCost(null);
    setForm({ ...EMPTY_FORM, category: defaultCat });
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditingCost(item);
    setForm({
      date: item.date,
      category: item.category,
      pondId: item.pondId || '',
      description: item.description,
      amount: String(item.amount),
      vendor: item.vendor || '',
      note: item.note || '',
    });
    setModalOpen(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    const amount = Number(form.amount);
    if (!form.description.trim() || !amount || amount <= 0) {
      notify('Enter a valid description and amount', 'error');
      return;
    }
    const payload = {
      date: form.date,
      category: form.category,
      pondId: form.pondId || null,
      description: form.description.trim(),
      amount: Number(amount.toFixed(2)),
      vendor: form.vendor.trim() || 'General Vendor',
      note: form.note.trim(),
    };
    if (editingCost) {
      dispatch({ type: 'UPDATE_FARM_COST', payload: { ...editingCost, ...payload } });
      notify(`Updated ${payload.category} expense`);
    } else {
      dispatch({ type: 'ADD_FARM_COST', payload: { id: generateId('cst'), ...payload } });
      notify(`Logged ${payload.category} expense (${formatCurrency(payload.amount, currency)})`);
    }
    setModalOpen(false);
    setEditingCost(null);
  };

  const handleSaveBudgets = (e) => {
    e.preventDefault();
    dispatch({
      type: 'UPDATE_SETTINGS',
      payload: {
        expenseBudgets: {
          Feed: Number(budgetDraft.Feed) || 0,
          Electricity: Number(budgetDraft.Electricity) || 0,
          Medicines: Number(budgetDraft.Medicines) || 0,
          Maintenance: Number(budgetDraft.Maintenance) || 0,
        },
      },
    });
    setBudgetModalOpen(false);
    notify('Monthly expense budgets updated');
  };

  const handleExport = () => {
    const rows = filteredCosts.map((c) => ({
      Date: c.date,
      Category: c.category,
      Pond: c.pondId ? state.ponds.find((p) => p.id === c.pondId)?.name || c.pondId : 'Farm-wide',
      Description: c.description,
      Amount: c.amount,
      Vendor: c.vendor,
      Note: c.note || '',
    }));
    exportToCSV('aquaflow-expenses.csv', rows);
    notify('Exported expenses CSV', 'info');
  };

  const tooltipStyle = {
    backgroundColor: isDark ? '#082032' : '#ffffff',
    borderColor: isDark ? '#1e3a4d' : '#b9e5fc',
    borderRadius: '12px',
    fontSize: '12px',
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-hero-gradient text-white p-6 sm:p-7 shadow-soft">
        <div className="pointer-events-none absolute -top-24 -right-12 w-72 h-72 rounded-full bg-mint-300/20 blur-3xl" />
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-white/15 text-mint-200 border border-white/20">
              <Receipt className="w-3.5 h-3.5" /> Farm Operating Expenses
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Expense Management
            </h2>
            <p className="text-sm text-sky-100/90">
              Monitor and budget <strong>feed</strong>, <strong>electricity</strong>,{' '}
              <strong>medicines</strong>, and <strong>maintenance</strong> costs across your entire
              aquaculture operation.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => {
                setBudgetDraft(budgets);
                setBudgetModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs border border-white/25 transition-all"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" /> Set Budgets
            </button>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs border border-white/25 transition-all"
            >
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
            <button
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs border border-white/25 transition-all"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <button
              onClick={() => openAdd()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-mint-400 hover:bg-mint-300 text-ocean-950 font-bold text-xs shadow-mint transition-all"
            >
              <Plus className="w-4 h-4" /> Add Expense
            </button>
          </div>
        </div>
      </div>

      {/* Summary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Total Expenses"
          value={formatCurrency(summary.total, currency)}
          subtitle={`${costs.length} recorded entries`}
          icon={Receipt}
          tone="aqua"
        />
        <StatCard
          title="Highest Category"
          value={summary.topCat.label}
          subtitle={formatCurrency(summary.byCat[summary.topCat.key], currency)}
          icon={summary.topCat.icon}
          tone="amber"
        />
        <StatCard
          title="Avg Monthly Spend"
          value={formatCurrency(Math.round(summary.avgMonthly), currency)}
          subtitle={`Across ${monthOptions.length || 1} month${monthOptions.length === 1 ? '' : 's'}`}
          icon={TrendingUp}
          tone="indigo"
        />
        <StatCard
          title="Cost-to-Revenue Ratio"
          value={`${summary.revPct}%`}
          trend={Number(summary.revPct) <= 65 ? 'Healthy' : 'Watch'}
          trendUp={Number(summary.revPct) <= 65}
          subtitle={`vs ${formatCurrency(summary.totalRevenue, currency)} rev`}
          icon={DollarSign}
          tone={Number(summary.revPct) <= 65 ? 'emerald' : 'rose'}
        />
      </div>

      {/* 4 Category Cards with Monthly Budget Progress */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          const totalSpent = summary.byCat[cat.key] || 0;
          const monthSpent = summary.currentMonthByCat[cat.key] || 0;
          const budget = Number(budgets[cat.key]) || cat.defaultBudget;
          const pctBudget = budget > 0 ? Math.min(100, Math.round((monthSpent / budget) * 100)) : 0;
          const over = monthSpent > budget;
          const active = categoryFilter === cat.key;

          return (
            <button
              key={cat.key}
              onClick={() => setCategoryFilter(active ? 'All' : cat.key)}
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
                <Badge variant={over ? 'critical' : cat.badge}>
                  {over ? 'Over budget' : `${summary.countByCat[cat.key]} entries`}
                </Badge>
              </div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-ocean-700/70 dark:text-sky-300">
                {cat.label}
              </p>
              <p className="text-2xl font-extrabold text-ocean-950 dark:text-white mt-0.5 tabular-nums">
                {formatCurrency(totalSpent, currency)}
              </p>
              <div className="mt-3 pt-2.5 border-t border-sky-100 dark:border-slate-800">
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-slate-500">{latestMonth} vs budget</span>
                  <span className={`font-bold tabular-nums ${over ? 'text-rose-600' : 'text-ocean-800 dark:text-mint-300'}`}>
                    {formatCurrency(monthSpent, currency)} / {formatCurrency(budget, currency)}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-ocean-50 dark:bg-navy-800 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${pctBudget}%`,
                      backgroundColor: over ? '#f43f5e' : cat.color,
                    }}
                  />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2">
          <h3 className="text-base font-extrabold text-ocean-950 dark:text-white mb-0.5">
            Monthly Expense Trend
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Stacked breakdown of Feed, Electricity, Medicines, and Maintenance
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyStacked} margin={{ top: 8, right: 16, left: -6, bottom: 0 }}>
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
            Category Share
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
            Total spend distribution
          </p>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={donutData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={72}
                  paddingAngle={4}
                >
                  {donutData.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatCurrency(v, currency)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap justify-center gap-x-3 gap-y-1.5 text-[11px] font-semibold">
            {donutData.map((d) => (
              <span key={d.name} className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                {d.name}
              </span>
            ))}
          </div>
        </Card>
      </div>

      {/* Expense Ledger */}
      <Card padding="p-0" className="overflow-hidden">
        <div className="px-5 py-4 border-b border-sky-100 dark:border-slate-800 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-base font-extrabold text-ocean-950 dark:text-white">
              Expense Ledger
            </h3>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-ocean-50 text-ocean-800 dark:bg-navy-800 dark:text-mint-300 tabular-nums">
              Total: {formatCurrency(filteredTotal, currency)} ({filteredCosts.length})
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search description, vendor..."
              className="w-full sm:w-52"
            />
            <select
              className={`${selectClass} w-auto py-2 text-xs`}
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="All">All Categories</option>
              {CATEGORIES.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
            <select
              className={`${selectClass} w-auto py-2 text-xs`}
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
            >
              <option value="all">All Months</option>
              {monthOptions.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <select
              className={`${selectClass} w-auto py-2 text-xs`}
              value={pondFilter}
              onChange={(e) => setPondFilter(e.target.value)}
            >
              <option value="all">All Ponds</option>
              <option value="general">Farm-wide</option>
              {state.ponds.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code}
                </option>
              ))}
            </select>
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
                const cat = CATEGORIES.find((x) => x.key === c.category) || CATEGORIES[0];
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
                      <p className="font-semibold text-ocean-950 dark:text-white">{c.description}</p>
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
                      <Button variant="ghost" size="icon" onClick={() => openEdit(c)}>
                        <Edit2 className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="hover:text-rose-600"
                        onClick={() => setDeleteTarget(c)}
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

      {/* Add / Edit Expense Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingCost(null);
        }}
        title={editingCost ? 'Edit Expense' : 'Add Farm Expense'}
        subtitle="Changes sync automatically with Harvest profitability reports."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const active = form.category === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setForm({ ...form, category: cat.key })}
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
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                required
              />
            </FormField>
            <FormField label={`Amount (${currency}) *`}>
              <input
                type="number"
                min="0.01"
                step="0.01"
                className={inputClass}
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                required
              />
            </FormField>
          </div>
          <FormField label="Description *">
            <input
              className={inputClass}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="e.g., Paddlewheel electricity bill or feed batch"
              required
            />
          </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Pond / Unit">
              <select
                className={selectClass}
                value={form.pondId}
                onChange={(e) => setForm({ ...form, pondId: e.target.value })}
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
                value={form.vendor}
                onChange={(e) => setForm({ ...form, vendor: e.target.value })}
                placeholder="e.g., Coastal Power Utility"
              />
            </FormField>
          </div>
          <FormField label="Note (optional)">
            <input
              className={inputClass}
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              placeholder="Invoice # or remarks"
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() => {
                setModalOpen(false);
                setEditingCost(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit">{editingCost ? 'Save Changes' : 'Save Expense'}</Button>
          </div>
        </form>
      </Modal>

      {/* Monthly Budget Modal */}
      <Modal
        isOpen={budgetModalOpen}
        onClose={() => setBudgetModalOpen(false)}
        title="Configure Monthly Budgets"
        subtitle={`Set target monthly limits (${currency}) for each operating expense category.`}
        size="sm"
      >
        <form onSubmit={handleSaveBudgets} className="space-y-4">
          {CATEGORIES.map((cat) => (
            <FormField key={cat.key} label={`${cat.label} Monthly Budget (${currency})`}>
              <input
                type="number"
                min="0"
                className={inputClass}
                value={budgetDraft[cat.key]}
                onChange={(e) =>
                  setBudgetDraft({ ...budgetDraft, [cat.key]: e.target.value })
                }
              />
            </FormField>
          ))}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setBudgetModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Budgets</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete expense?"
        message={`Remove "${deleteTarget?.description}" (${formatCurrency(deleteTarget?.amount || 0, currency)})?`}
        confirmText="Delete"
        onConfirm={() => {
          dispatch({ type: 'DELETE_FARM_COST', payload: deleteTarget.id });
          notify('Deleted expense record', 'info');
        }}
      />
    </div>
  );
}
