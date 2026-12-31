import { useMemo, useState } from 'react';
import { Calculator, CheckCircle2, Clock, Plus, RotateCcw, Trash2, UtensilsCrossed } from 'lucide-react';
import { useFarm } from '../context/FarmContext';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { FormField, inputClass, selectClass } from '../components/ui/FormField';
import { calculateFCR, formatDate, generateId } from '../utils/formatters';

export function Feeding() {
  const { state, dispatch, notify } = useFarm();
  const feedItems = state.inventory.filter((i) => i.category === 'Feed');

  const [logModalOpen, setLogModalOpen] = useState(false);
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);

  const [feedForm, setFeedForm] = useState({
    pondId: state.ponds[0]?.id || '',
    inventoryId: feedItems[0]?.id || '',
    quantityKg: 25,
    appetite: 'high',
    recordedBy: state.settings.manager,
  });

  const [scheduleForm, setScheduleForm] = useState({
    pondId: state.ponds[0]?.id || '',
    time: '10:00',
    inventoryId: feedItems[0]?.id || '',
    quantityKg: 20,
  });

  // FCR Calculator state
  const [fcrFeed, setFcrFeed] = useState(1450);
  const [fcrGain, setFcrGain] = useState(980);
  const fcrValue = useMemo(() => calculateFCR(Number(fcrFeed), Number(fcrGain)), [fcrFeed, fcrGain]);

  const totalScheduledKg = state.feedingSchedule.reduce((s, i) => s + i.quantityKg, 0);
  const completedCount = state.feedingSchedule.filter((s) => s.status === 'done').length;

  const handleMarkFed = (scheduleId) => {
    dispatch({ type: 'COMPLETE_SCHEDULED_FEED', payload: { scheduleId } });
    notify('Feeding completed and deducted from inventory');
  };

  const handleLogFeed = (e) => {
    e.preventDefault();
    const inv = state.inventory.find((i) => i.id === feedForm.inventoryId);
    const now = new Date();
    dispatch({
      type: 'ADD_FEED_LOG',
      payload: {
        id: generateId('fl'),
        pondId: feedForm.pondId,
        inventoryId: feedForm.inventoryId,
        feedType: inv?.name || 'Custom Feed',
        quantityKg: Number(feedForm.quantityKg),
        appetite: feedForm.appetite,
        date: now.toISOString().slice(0, 10),
        time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
        recordedBy: feedForm.recordedBy,
      },
    });
    notify('Ad-hoc feeding logged');
    setLogModalOpen(false);
  };

  const handleAddSchedule = (e) => {
    e.preventDefault();
    const inv = state.inventory.find((i) => i.id === scheduleForm.inventoryId);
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
    setScheduleModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Completed today:{' '}
            <strong className="text-slate-900 dark:text-white tabular-nums">
              {completedCount}/{state.feedingSchedule.length}
            </strong>{' '}
            sessions · Planned total:{' '}
            <strong className="text-slate-900 dark:text-white tabular-nums">
              {totalScheduledKg} kg
            </strong>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              dispatch({ type: 'RESET_DAILY_SCHEDULE' });
              notify('Daily feeding schedule reset for new day', 'info');
            }}
          >
            <RotateCcw className="w-4 h-4" /> Reset Day
          </Button>
          <Button variant="soft" onClick={() => setScheduleModalOpen(true)}>
            <Clock className="w-4 h-4" /> Add Slot
          </Button>
          <Button onClick={() => setLogModalOpen(true)}>
            <Plus className="w-4 h-4" /> Log Feeding
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Daily Schedule */}
        <Card className="xl:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <UtensilsCrossed className="w-4 h-4 text-aqua-600" /> Daily Feeding Schedule
            </h2>
          </div>
          <div className="space-y-2.5">
            {state.feedingSchedule.map((item) => {
              const pond = state.ponds.find((p) => p.id === item.pondId);
              return (
                <div
                  key={item.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/50 dark:bg-navy-800/40"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="px-3 py-1.5 rounded-xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-700 text-xs font-extrabold text-aqua-700 dark:text-aqua-400 tabular-nums">
                      {item.time}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                        {pond?.name || 'Unknown Pond'}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {item.feedType} ·{' '}
                        <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                          {item.quantityKg} kg
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 self-end sm:self-center">
                    {item.status === 'done' ? (
                      <Badge variant="optimal" dot>
                        Fed at {item.completedAt}
                      </Badge>
                    ) : (
                      <Button size="sm" onClick={() => handleMarkFed(item.id)}>
                        <CheckCircle2 className="w-3.5 h-3.5" /> Mark Fed
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="hover:text-rose-600"
                      onClick={() => dispatch({ type: 'DELETE_SCHEDULE_ITEM', payload: item.id })}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        {/* FCR Calculator */}
        <Card className="flex flex-col">
          <div className="flex items-center gap-2 mb-1">
            <Calculator className="w-4 h-4 text-aqua-600" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">FCR Calculator</h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Feed Conversion Ratio = Total Feed ÷ Biomass Gain
          </p>
          <div className="space-y-3">
            <FormField label="Total Feed Given (kg)">
              <input
                type="number"
                min="0"
                className={inputClass}
                value={fcrFeed}
                onChange={(e) => setFcrFeed(e.target.value)}
              />
            </FormField>
            <FormField label="Net Biomass Gain (kg)">
              <input
                type="number"
                min="1"
                className={inputClass}
                value={fcrGain}
                onChange={(e) => setFcrGain(e.target.value)}
              />
            </FormField>
          </div>
          <div className="mt-5 p-5 rounded-2xl bg-gradient-to-br from-ocean-50 via-white to-mint-50 dark:from-ocean-950/60 dark:via-navy-900 dark:to-mint-950/40 border border-mint-200/80 dark:border-ocean-800 text-center">
            <p className="text-xs font-semibold uppercase tracking-wide text-aqua-700 dark:text-aqua-300">
              Calculated FCR
            </p>
            <p className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
              {fcrValue}
            </p>
            <div className="mt-2">
              <Badge
                variant={fcrValue <= 1.5 ? 'optimal' : fcrValue <= 1.9 ? 'warning' : 'critical'}
              >
                {fcrValue <= 1.5
                  ? 'Excellent efficiency'
                  : fcrValue <= 1.9
                    ? 'Moderate efficiency'
                    : 'Needs ration review'}
              </Badge>
            </div>
          </div>
        </Card>
      </div>

      {/* Feeding history */}
      <Card padding="p-0" className="overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Feeding History</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-navy-800/70">
              <tr className="text-left text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-semibold">Date & Time</th>
                <th className="py-3 px-3 font-semibold">Pond</th>
                <th className="py-3 px-3 font-semibold">Feed Type</th>
                <th className="py-3 px-3 font-semibold">Quantity</th>
                <th className="py-3 px-3 font-semibold">Appetite</th>
                <th className="py-3 px-4 font-semibold">Logged By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {state.feedingLogs.map((log) => {
                const pond = state.ponds.find((p) => p.id === log.pondId);
                return (
                  <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-navy-800/40">
                    <td className="py-3 px-4 whitespace-nowrap tabular-nums">
                      {formatDate(log.date)} · {log.time}
                    </td>
                    <td className="py-3 px-3 font-semibold">{pond?.code || '—'}</td>
                    <td className="py-3 px-3">{log.feedType}</td>
                    <td className="py-3 px-3 font-bold tabular-nums">{log.quantityKg} kg</td>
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
                    <td className="py-3 px-4 text-slate-500 dark:text-slate-400">
                      {log.recordedBy}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Log Feeding Modal */}
      <Modal
        isOpen={logModalOpen}
        onClose={() => setLogModalOpen(false)}
        title="Log Feeding Session"
        subtitle="Automatically deducts quantity from your selected feed inventory."
      >
        <form onSubmit={handleLogFeed} className="space-y-4">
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
                  {i.name} ({i.quantity} {i.unit} in stock)
                </option>
              ))}
            </select>
          </FormField>
          <div className="grid grid-cols-2 gap-4">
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
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setLogModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Log Feed</Button>
          </div>
        </form>
      </Modal>

      {/* Add Schedule Slot Modal */}
      <Modal
        isOpen={scheduleModalOpen}
        onClose={() => setScheduleModalOpen(false)}
        title="Add Scheduled Feeding Slot"
      >
        <form onSubmit={handleAddSchedule} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Time">
              <input
                type="time"
                className={inputClass}
                value={scheduleForm.time}
                onChange={(e) => setScheduleForm({ ...scheduleForm, time: e.target.value })}
                required
              />
            </FormField>
            <FormField label="Quantity (kg)">
              <input
                type="number"
                min="1"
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
                  {i.name}
                </option>
              ))}
            </select>
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setScheduleModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Add Slot</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
