import { useMemo, useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  Edit2,
  Package,
  Plus,
  RotateCcw,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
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
  calculateFCR,
  exportToCSV,
  formatDate,
  formatNumber,
  generateId,
} from '../utils/formatters';

export function Feeding() {
  const { state, dispatch, notify } = useFarm();
  const isDark = state.settings.theme === 'dark';
  const feedItems = state.inventory.filter((i) => i.category === 'Feed');

  // Schedule filters
  const [schedPondFilter, setSchedPondFilter] = useState('all');
  const [schedStatusFilter, setSchedStatusFilter] = useState('all');

  // Record filters
  const [logSearch, setLogSearch] = useState('');
  const [logPondFilter, setLogPondFilter] = useState('all');
  const [logDateFilter, setLogDateFilter] = useState('');

  // Modals
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState(null);
  const [confirmFeedSlot, setConfirmFeedSlot] = useState(null);
  const [confirmFeedQty, setConfirmFeedQty] = useState('');
  const [confirmFeedAppetite, setConfirmFeedAppetite] = useState('high');
  const [deleteLogTarget, setDeleteLogTarget] = useState(null);

  const [feedForm, setFeedForm] = useState({
    pondId: state.ponds[0]?.id || '',
    inventoryId: feedItems[0]?.id || '',
    date: new Date().toISOString().slice(0, 10),
    time: new Date().toTimeString().slice(0, 5),
    quantityKg: 25,
    appetite: 'high',
    note: '',
    recordedBy: state.settings.manager,
  });

  const [scheduleForm, setScheduleForm] = useState({
    pondId: state.ponds[0]?.id || '',
    time: '10:00',
    inventoryId: feedItems[0]?.id || '',
    quantityKg: 20,
  });

  // FCR Calculator
  const [fcrFeed, setFcrFeed] = useState(1450);
  const [fcrGain, setFcrGain] = useState(980);
  const fcrValue = useMemo(() => calculateFCR(Number(fcrFeed), Number(fcrGain)), [fcrFeed, fcrGain]);

  const today = new Date().toISOString().slice(0, 10);

  // KPI metrics
  const metrics = useMemo(() => {
    const totalPlannedKg = state.feedingSchedule.reduce((s, i) => s + Number(i.quantityKg || 0), 0);
    const doneSlots = state.feedingSchedule.filter((s) => s.status === 'done');
    const dispensedKg = doneSlots.reduce(
      (s, i) => s + Number(i.actualQty ?? i.quantityKg ?? 0),
      0
    );
    const remainingStockKg = feedItems.reduce((s, i) => s + Number(i.quantity || 0), 0);
    const pct = state.feedingSchedule.length
      ? Math.round((doneSlots.length / state.feedingSchedule.length) * 100)
      : 0;
    const todayLogsKg = state.feedingLogs
      .filter((l) => l.date === today)
      .reduce((s, l) => s + Number(l.quantityKg || 0), 0);

    return {
      totalPlannedKg,
      dispensedKg,
      doneCount: doneSlots.length,
      totalSlots: state.feedingSchedule.length,
      remainingStockKg,
      pct,
      todayLogsKg,
    };
  }, [state.feedingSchedule, state.feedingLogs, feedItems, today]);

  // Planned vs Actual Feed by Pond chart data
  const chartByPond = useMemo(() => {
    const map = {};
    state.feedingSchedule.forEach((s) => {
      const pond = state.ponds.find((p) => p.id === s.pondId);
      const code = pond?.code || '—';
      if (!map[code]) map[code] = { pond: code, planned: 0, actual: 0 };
      map[code].planned += Number(s.quantityKg || 0);
      if (s.status === 'done') {
        map[code].actual += Number(s.actualQty ?? s.quantityKg ?? 0);
      }
    });
    return Object.values(map).sort((a, b) => a.pond.localeCompare(b.pond));
  }, [state.feedingSchedule, state.ponds]);

  const filteredSchedule = useMemo(() => {
    return state.feedingSchedule.filter((s) => {
      const matchPond = schedPondFilter === 'all' || s.pondId === schedPondFilter;
      const matchStatus = schedStatusFilter === 'all' || s.status === schedStatusFilter;
      return matchPond && matchStatus;
    });
  }, [state.feedingSchedule, schedPondFilter, schedStatusFilter]);

  const filteredLogs = useMemo(() => {
    const q = logSearch.toLowerCase();
    return state.feedingLogs.filter((log) => {
      const pond = state.ponds.find((p) => p.id === log.pondId);
      const matchPond = logPondFilter === 'all' || log.pondId === logPondFilter;
      const matchDate = !logDateFilter || log.date === logDateFilter;
      const matchQ =
        !q ||
        log.feedType.toLowerCase().includes(q) ||
        (log.recordedBy || '').toLowerCase().includes(q) ||
        (log.note || '').toLowerCase().includes(q) ||
        (pond?.name || '').toLowerCase().includes(q) ||
        (pond?.code || '').toLowerCase().includes(q);
      return matchPond && matchDate && matchQ;
    });
  }, [state.feedingLogs, state.ponds, logSearch, logPondFilter, logDateFilter]);

  const filteredLogsTotalKg = useMemo(
    () => filteredLogs.reduce((s, l) => s + Number(l.quantityKg || 0), 0),
    [filteredLogs]
  );

  const openMarkFedModal = (slot) => {
    setConfirmFeedSlot(slot);
    setConfirmFeedQty(String(slot.quantityKg));
    setConfirmFeedAppetite('high');
  };

  const handleConfirmMarkFed = (e) => {
    e.preventDefault();
    if (!confirmFeedSlot) return;
    const qty = Number(confirmFeedQty);
    if (!qty || qty <= 0) {
      notify('Enter a valid feed quantity', 'error');
      return;
    }
    dispatch({
      type: 'COMPLETE_SCHEDULED_FEED',
      payload: {
        scheduleId: confirmFeedSlot.id,
        actualQty: qty,
        appetite: confirmFeedAppetite,
      },
    });
    notify(`Recorded ${qty} kg feeding & updated feed inventory`);
    setConfirmFeedSlot(null);
  };

  const openAddSchedule = () => {
    setEditingSlot(null);
    setScheduleForm({
      pondId: state.ponds[0]?.id || '',
      time: '10:00',
      inventoryId: feedItems[0]?.id || '',
      quantityKg: 20,
    });
    setScheduleModalOpen(true);
  };

  const openEditSchedule = (slot) => {
    setEditingSlot(slot);
    setScheduleForm({
      pondId: slot.pondId,
      time: slot.time,
      inventoryId: slot.inventoryId || feedItems[0]?.id || '',
      quantityKg: slot.quantityKg,
    });
    setScheduleModalOpen(true);
  };

  const handleSaveSchedule = (e) => {
    e.preventDefault();
    const inv = state.inventory.find((i) => i.id === scheduleForm.inventoryId);
    if (editingSlot) {
      dispatch({
        type: 'UPDATE_SCHEDULE_ITEM',
        payload: {
          id: editingSlot.id,
          pondId: scheduleForm.pondId,
          time: scheduleForm.time,
          inventoryId: scheduleForm.inventoryId,
          feedType: inv?.name || editingSlot.feedType,
          quantityKg: Number(scheduleForm.quantityKg),
        },
      });
      notify('Updated feeding schedule slot');
    } else {
      dispatch({
        type: 'ADD_SCHEDULE_ITEM',
        payload: {
          id: generateId('fs'),
          pondId: scheduleForm.pondId,
          time: scheduleForm.time,
          inventoryId: scheduleForm.inventoryId,
          feedType: inv?.name || 'General Feed',
          quantityKg: Number(scheduleForm.quantityKg),
          status: 'pending',
          completedAt: null,
        },
      });
      notify('Added feeding schedule slot');
    }
    setScheduleModalOpen(false);
    setEditingSlot(null);
  };

  const handleLogFeed = (e) => {
    e.preventDefault();
    const inv = state.inventory.find((i) => i.id === feedForm.inventoryId);
    dispatch({
      type: 'ADD_FEED_LOG',
      payload: {
        id: generateId('fl'),
        pondId: feedForm.pondId,
        inventoryId: feedForm.inventoryId,
        feedType: inv?.name || 'Custom Feed',
        quantityKg: Number(feedForm.quantityKg),
        appetite: feedForm.appetite,
        date: feedForm.date,
        time: feedForm.time,
        note: feedForm.note.trim(),
        recordedBy: feedForm.recordedBy.trim() || state.settings.manager,
      },
    });
    notify(`Logged ${feedForm.quantityKg} kg feed record`);
    setLogModalOpen(false);
    setFeedForm((p) => ({ ...p, note: '' }));
  };

  const handleExportLogs = () => {
    const rows = filteredLogs.map((l) => ({
      Date: l.date,
      Time: l.time,
      Pond: state.ponds.find((p) => p.id === l.pondId)?.name || l.pondId,
      FeedType: l.feedType,
      Quantity_kg: l.quantityKg,
      Appetite: l.appetite,
      RecordedBy: l.recordedBy,
      Note: l.note || '',
    }));
    exportToCSV('feed-quantity-records.csv', rows);
    notify('Exported feed quantity records CSV', 'info');
  };

  return (
    <div className="space-y-6">
      {/* Daily Progress Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-hero-gradient text-white p-6 sm:p-7 shadow-soft">
        <div className="pointer-events-none absolute -top-24 -right-12 w-72 h-72 rounded-full bg-mint-300/20 blur-3xl" />
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5 flex-1 max-w-xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-white/15 text-mint-200 border border-white/20">
              <UtensilsCrossed className="w-3.5 h-3.5" /> Daily Ration Tracker
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Daily Fish Feeding Management
            </h2>
            <p className="text-sm text-sky-100/90">
              {metrics.doneCount} of {metrics.totalSlots} scheduled sessions completed today ·{' '}
              <strong className="text-mint-200">{metrics.dispensedKg} kg</strong> of{' '}
              <strong className="text-white">{metrics.totalPlannedKg} kg</strong> planned ration
              dispensed.
            </p>
            <div className="h-2.5 rounded-full bg-white/20 overflow-hidden max-w-md">
              <div
                className="h-full rounded-full bg-gradient-to-r from-mint-300 to-mint-400 transition-all duration-500"
                style={{ width: `${metrics.pct}%` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={() => {
                dispatch({ type: 'RESET_DAILY_SCHEDULE' });
                notify('Daily feeding schedule reset for a new day', 'info');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs border border-white/25 transition-all"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Day
            </button>
            <button
              onClick={openAddSchedule}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs border border-white/25 transition-all"
            >
              <Clock className="w-3.5 h-3.5" /> Add Schedule
            </button>
            <button
              onClick={() => setLogModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-mint-400 hover:bg-mint-300 text-ocean-950 font-bold text-xs shadow-mint transition-all"
            >
              <Plus className="w-4 h-4" /> Log Feed Qty
            </button>
          </div>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Planned Daily Feed"
          value={`${formatNumber(metrics.totalPlannedKg)} kg`}
          subtitle={`${metrics.totalSlots} scheduled slots`}
          icon={Clock}
          tone="aqua"
        />
        <StatCard
          title="Dispensed Today"
          value={`${formatNumber(metrics.dispensedKg)} kg`}
          trend={`${metrics.pct}% complete`}
          trendUp={metrics.pct >= 50}
          subtitle={`${metrics.doneCount}/${metrics.totalSlots} sessions done`}
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          title="Logged Today"
          value={`${formatNumber(metrics.todayLogsKg)} kg`}
          subtitle="Includes ad-hoc records"
          icon={ClipboardList}
          tone="indigo"
        />
        <StatCard
          title="Feed Inventory"
          value={`${formatNumber(metrics.remainingStockKg)} kg`}
          subtitle={`${feedItems.length} feed types in stock`}
          icon={Package}
          tone={metrics.remainingStockKg < 300 ? 'amber' : 'emerald'}
        />
      </div>

      {/* Schedule & FCR Row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Daily Feeding Schedule */}
        <Card className="xl:col-span-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-extrabold text-ocean-950 dark:text-white flex items-center gap-2">
                <UtensilsCrossed className="w-4 h-4 text-ocean-600" /> Daily Feeding Schedule
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click Mark Fed to confirm actual quantity used and deduct from inventory
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <select
                className={`${selectClass} w-auto py-1.5 text-xs`}
                value={schedPondFilter}
                onChange={(e) => setSchedPondFilter(e.target.value)}
              >
                <option value="all">All Ponds</option>
                {state.ponds.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code}
                  </option>
                ))}
              </select>
              <select
                className={`${selectClass} w-auto py-1.5 text-xs`}
                value={schedStatusFilter}
                onChange={(e) => setSchedStatusFilter(e.target.value)}
              >
                <option value="all">All Status</option>
                <option value="pending">Pending</option>
                <option value="done">Fed</option>
              </select>
            </div>
          </div>

          <div className="space-y-2.5">
            {filteredSchedule.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">
                No feeding schedule slots match your filter.
              </p>
            ) : (
              filteredSchedule.map((item) => {
                const pond = state.ponds.find((p) => p.id === item.pondId);
                return (
                  <div
                    key={item.id}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl border transition-colors ${
                      item.status === 'done'
                        ? 'bg-mint-50/50 dark:bg-mint-900/15 border-mint-200/70 dark:border-mint-800/50'
                        : 'bg-ocean-50/40 dark:bg-navy-800/40 border-sky-100 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="px-3 py-1.5 rounded-xl bg-white dark:bg-navy-900 border border-sky-200/80 dark:border-slate-700 text-xs font-extrabold text-ocean-700 dark:text-mint-300 tabular-nums">
                        {item.time}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-ocean-950 dark:text-slate-100 truncate">
                          {pond?.name || 'Unknown Pond'}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {item.feedType} ·{' '}
                          <span className="font-bold text-ocean-800 dark:text-slate-200 tabular-nums">
                            {item.quantityKg} kg planned
                          </span>
                          {item.status === 'done' && item.actualQty !== undefined && (
                            <span className="ml-1.5 text-mint-700 dark:text-mint-300 font-semibold tabular-nums">
                              (actual: {item.actualQty} kg)
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 self-end sm:self-center">
                      {item.status === 'done' ? (
                        <Badge variant="optimal" dot>
                          Fed at {item.completedAt}
                        </Badge>
                      ) : (
                        <Button size="sm" onClick={() => openMarkFedModal(item)}>
                          <CheckCircle2 className="w-3.5 h-3.5" /> Mark Fed
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEditSchedule(item)}
                        title="Edit slot"
                      >
                        <Edit2 className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="hover:text-rose-600"
                        onClick={() => dispatch({ type: 'DELETE_SCHEDULE_ITEM', payload: item.id })}
                        title="Delete slot"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </Card>

        {/* Right column: Planned vs Actual Chart + FCR Calculator */}
        <div className="space-y-6">
          <Card>
            <h3 className="text-sm font-extrabold text-ocean-950 dark:text-white mb-0.5">
              Feed Qty by Pond (kg)
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-3">
              Planned vs. actual dispensed today
            </p>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartByPond} margin={{ top: 5, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e3a4d' : '#dff2fe'} vertical={false} />
                  <XAxis dataKey="pond" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="planned" name="Planned" fill="#027bbd" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="actual" name="Actual" fill="#22c567" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card>
            <div className="flex items-center gap-2 mb-1">
              <Calculator className="w-4 h-4 text-ocean-600" />
              <h3 className="text-sm font-extrabold text-ocean-950 dark:text-white">
                FCR Calculator
              </h3>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-3">
              Feed Conversion Ratio = Feed Given ÷ Biomass Gain
            </p>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Feed Given (kg)">
                <input
                  type="number"
                  min="0"
                  className={inputClass}
                  value={fcrFeed}
                  onChange={(e) => setFcrFeed(e.target.value)}
                />
              </FormField>
              <FormField label="Biomass Gain (kg)">
                <input
                  type="number"
                  min="1"
                  className={inputClass}
                  value={fcrGain}
                  onChange={(e) => setFcrGain(e.target.value)}
                />
              </FormField>
            </div>
            <div className="mt-4 p-4 rounded-2xl bg-gradient-to-br from-ocean-50 via-white to-mint-50 dark:from-ocean-950/60 dark:via-navy-900 dark:to-mint-950/40 border border-mint-200/80 dark:border-ocean-800 text-center">
              <p className="text-[10px] font-bold uppercase tracking-wider text-ocean-700 dark:text-sky-300">
                Calculated FCR
              </p>
              <p className="text-3xl font-extrabold text-ocean-950 dark:text-white mt-0.5 tabular-nums">
                {fcrValue}
              </p>
              <div className="mt-1.5">
                <Badge
                  variant={fcrValue <= 1.5 ? 'optimal' : fcrValue <= 1.9 ? 'warning' : 'critical'}
                >
                  {fcrValue <= 1.5
                    ? 'Excellent efficiency'
                    : fcrValue <= 1.9
                      ? 'Moderate efficiency'
                      : 'Review ration'}
                </Badge>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Feed Quantity Records Table */}
      <Card padding="p-0" className="overflow-hidden">
        <div className="px-5 py-4 border-b border-sky-100 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-base font-extrabold text-ocean-950 dark:text-white">
              Feed Quantity Records
            </h3>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-mint-100 text-mint-800 dark:bg-mint-900/40 dark:text-mint-300 tabular-nums">
              Total: {formatNumber(filteredLogsTotalKg, 1)} kg ({filteredLogs.length})
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={logSearch}
              onChange={setLogSearch}
              placeholder="Search feed, staff, note..."
              className="w-full sm:w-52"
            />
            <select
              className={`${selectClass} w-auto py-2 text-xs`}
              value={logPondFilter}
              onChange={(e) => setLogPondFilter(e.target.value)}
            >
              <option value="all">All Ponds</option>
              {state.ponds.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code}
                </option>
              ))}
            </select>
            <input
              type="date"
              className={`${inputClass} w-auto py-2 text-xs`}
              value={logDateFilter}
              onChange={(e) => setLogDateFilter(e.target.value)}
            />
            {logDateFilter && (
              <Button variant="ghost" size="sm" onClick={() => setLogDateFilter('')}>
                Clear
              </Button>
            )}
            <Button variant="secondary" size="sm" onClick={handleExportLogs}>
              <Download className="w-3.5 h-3.5" /> CSV
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-ocean-50/70 dark:bg-navy-800/70">
              <tr className="text-left text-[11px] uppercase tracking-wider text-ocean-800/80 dark:text-slate-400">
                <th className="py-3 px-4 font-bold">Date & Time</th>
                <th className="py-3 px-3 font-bold">Pond</th>
                <th className="py-3 px-3 font-bold">Feed Type</th>
                <th className="py-3 px-3 font-bold">Quantity</th>
                <th className="py-3 px-3 font-bold">Response</th>
                <th className="py-3 px-3 font-bold">Logged By</th>
                <th className="py-3 px-3 font-bold">Note</th>
                <th className="py-3 px-4 font-bold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-50 dark:divide-slate-800">
              {filteredLogs.map((log) => {
                const pond = state.ponds.find((p) => p.id === log.pondId);
                return (
                  <tr key={log.id} className="hover:bg-ocean-50/40 dark:hover:bg-navy-800/40">
                    <td className="py-3 px-4 whitespace-nowrap tabular-nums font-medium">
                      {formatDate(log.date)} · {log.time}
                    </td>
                    <td className="py-3 px-3 font-bold">{pond?.code || '—'}</td>
                    <td className="py-3 px-3">{log.feedType}</td>
                    <td className="py-3 px-3 font-extrabold text-ocean-800 dark:text-mint-300 tabular-nums">
                      {log.quantityKg} kg
                    </td>
                    <td className="py-3 px-3">
                      <Badge
                        variant={
                          log.appetite === 'high'
                            ? 'optimal'
                            : log.appetite === 'moderate'
                              ? 'warning'
                              : 'critical'
                        }
                      >
                        {log.appetite}
                      </Badge>
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                      {log.recordedBy}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-500 max-w-[180px] truncate">
                      {log.note || '—'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="hover:text-rose-600"
                        onClick={() => setDeleteLogTarget(log)}
                        title="Delete record"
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

      {/* Confirm Mark Fed Modal (adjust actual kg) */}
      <Modal
        isOpen={Boolean(confirmFeedSlot)}
        onClose={() => setConfirmFeedSlot(null)}
        title="Confirm Feeding Session"
        subtitle="Verify the actual feed quantity dispensed. Inventory is deducted automatically."
        size="sm"
      >
        {confirmFeedSlot && (
          <form onSubmit={handleConfirmMarkFed} className="space-y-4">
            <div className="p-3 rounded-xl bg-ocean-50/70 dark:bg-navy-800 text-xs">
              <p className="font-bold text-ocean-950 dark:text-white">
                {state.ponds.find((p) => p.id === confirmFeedSlot.pondId)?.name}
              </p>
              <p className="text-slate-500 mt-0.5">
                {confirmFeedSlot.time} · {confirmFeedSlot.feedType} (planned:{' '}
                {confirmFeedSlot.quantityKg} kg)
              </p>
            </div>
            <FormField label="Actual Feed Quantity (kg)">
              <input
                type="number"
                step="0.5"
                min="0.5"
                className={inputClass}
                value={confirmFeedQty}
                onChange={(e) => setConfirmFeedQty(e.target.value)}
                required
              />
            </FormField>
            <FormField label="Fish Feeding Response">
              <select
                className={selectClass}
                value={confirmFeedAppetite}
                onChange={(e) => setConfirmFeedAppetite(e.target.value)}
              >
                <option value="high">High (Strong appetite)</option>
                <option value="moderate">Moderate</option>
                <option value="low">Low (Check water quality)</option>
              </select>
            </FormField>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setConfirmFeedSlot(null)}>
                Cancel
              </Button>
              <Button type="submit">Confirm & Record</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Log Ad-hoc Feed Quantity Modal */}
      <Modal
        isOpen={logModalOpen}
        onClose={() => setLogModalOpen(false)}
        title="Log Feed Quantity Record"
        subtitle="Automatically deducts the entered quantity from your selected feed inventory."
      >
        <form onSubmit={handleLogFeed} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Pond / Tank">
              <select
                className={selectClass}
                value={feedForm.pondId}
                onChange={(e) => setFeedForm({ ...feedForm, pondId: e.target.value })}
              >
                {state.ponds.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Feed Item">
              <select
                className={selectClass}
                value={feedForm.inventoryId}
                onChange={(e) => setFeedForm({ ...feedForm, inventoryId: e.target.value })}
              >
                {feedItems.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name} ({i.quantity} {i.unit} left)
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
                value={feedForm.date}
                onChange={(e) => setFeedForm({ ...feedForm, date: e.target.value })}
                required
              />
            </FormField>
            <FormField label="Time">
              <input
                type="time"
                className={inputClass}
                value={feedForm.time}
                onChange={(e) => setFeedForm({ ...feedForm, time: e.target.value })}
                required
              />
            </FormField>
            <FormField label="Quantity (kg)">
              <input
                type="number"
                min="0.5"
                step="0.5"
                className={inputClass}
                value={feedForm.quantityKg}
                onChange={(e) => setFeedForm({ ...feedForm, quantityKg: e.target.value })}
                required
              />
            </FormField>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Feeding Response">
              <select
                className={selectClass}
                value={feedForm.appetite}
                onChange={(e) => setFeedForm({ ...feedForm, appetite: e.target.value })}
              >
                <option value="high">High</option>
                <option value="moderate">Moderate</option>
                <option value="low">Low</option>
              </select>
            </FormField>
            <FormField label="Recorded By">
              <input
                className={inputClass}
                value={feedForm.recordedBy}
                onChange={(e) => setFeedForm({ ...feedForm, recordedBy: e.target.value })}
              />
            </FormField>
          </div>
          <FormField label="Note (optional)">
            <input
              className={inputClass}
              value={feedForm.note}
              onChange={(e) => setFeedForm({ ...feedForm, note: e.target.value })}
              placeholder="e.g., Extra evening ration after grading"
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setLogModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Record</Button>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Schedule Slot Modal */}
      <Modal
        isOpen={scheduleModalOpen}
        onClose={() => {
          setScheduleModalOpen(false);
          setEditingSlot(null);
        }}
        title={editingSlot ? 'Edit Feeding Schedule Slot' : 'Add Feeding Schedule Slot'}
      >
        <form onSubmit={handleSaveSchedule} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Feeding Time">
              <input
                type="time"
                className={inputClass}
                value={scheduleForm.time}
                onChange={(e) => setScheduleForm({ ...scheduleForm, time: e.target.value })}
                required
              />
            </FormField>
            <FormField label="Planned Qty (kg)">
              <input
                type="number"
                min="1"
                step="0.5"
                className={inputClass}
                value={scheduleForm.quantityKg}
                onChange={(e) => setScheduleForm({ ...scheduleForm, quantityKg: e.target.value })}
                required
              />
            </FormField>
          </div>
          <FormField label="Pond / Tank">
            <select
              className={selectClass}
              value={scheduleForm.pondId}
              onChange={(e) => setScheduleForm({ ...scheduleForm, pondId: e.target.value })}
            >
              {state.ponds.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.name}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Feed Type">
            <select
              className={selectClass}
              value={scheduleForm.inventoryId}
              onChange={(e) => setScheduleForm({ ...scheduleForm, inventoryId: e.target.value })}
            >
              {feedItems.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} ({i.quantity} {i.unit} in stock)
                </option>
              ))}
            </select>
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() => {
                setScheduleModalOpen(false);
                setEditingSlot(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit">{editingSlot ? 'Save Changes' : 'Add Slot'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteLogTarget)}
        onClose={() => setDeleteLogTarget(null)}
        title="Delete feed record?"
        message={`Remove the ${deleteLogTarget?.quantityKg} kg feeding record from ${deleteLogTarget?.date}?`}
        confirmText="Delete Record"
        onConfirm={() => {
          dispatch({ type: 'DELETE_FEED_LOG', payload: deleteLogTarget.id });
          notify('Deleted feed quantity record', 'info');
        }}
      />
    </div>
  );
}
