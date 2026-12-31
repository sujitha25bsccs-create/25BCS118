import { useState } from 'react';
import {
  Bell,
  Check,
  CheckCircle2,
  ClipboardList,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useFarm } from '../context/FarmContext';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { FormField, inputClass, selectClass } from '../components/ui/FormField';
import { formatDate, generateId } from '../utils/formatters';

export function AlertsTasks({ onNavigate }) {
  const { state, dispatch, alerts, notify } = useFarm();
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPond, setTaskPond] = useState('');
  const [taskPriority, setTaskPriority] = useState('medium');
  const [taskAssignee, setTaskAssignee] = useState(state.settings.manager);
  const [taskDue, setTaskDue] = useState(new Date().toISOString().slice(0, 10));

  const handleAddTask = (e) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    dispatch({
      type: 'ADD_TASK',
      payload: {
        id: generateId('tsk'),
        title: taskTitle.trim(),
        pondId: taskPond || null,
        assignee: taskAssignee.trim() || state.settings.manager,
        priority: taskPriority,
        dueDate: taskDue,
        completed: false,
      },
    });
    setTaskTitle('');
    notify('Task added');
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
      {/* Alerts column */}
      <Card className="flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Bell className="w-4 h-4 text-amber-500" /> Active Alerts ({alerts.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Automatically generated from water readings & low stock
            </p>
          </div>
          {state.resolvedAlerts.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                dispatch({ type: 'RESTORE_ALERTS' });
                notify('Restored dismissed alerts', 'info');
              }}
            >
              <RotateCcw className="w-3.5 h-3.5" /> Restore
            </Button>
          )}
        </div>

        <div className="space-y-3">
          {alerts.length === 0 ? (
            <div className="py-10 text-center">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
              <p className="text-sm font-semibold">No active alerts</p>
              <p className="text-xs text-slate-500 mt-0.5">
                All ponds and inventory levels look healthy.
              </p>
            </div>
          ) : (
            alerts.map((alert) => (
              <div
                key={alert.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-navy-800/40"
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <Badge variant={alert.severity} dot>
                    {alert.category} · {alert.severity}
                  </Badge>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onNavigate(alert.targetPage)}
                    >
                      Inspect
                    </Button>
                    <Button
                      variant="soft"
                      size="sm"
                      onClick={() => {
                        dispatch({ type: 'RESOLVE_ALERT', payload: alert.id });
                        notify('Alert acknowledged');
                      }}
                    >
                      <Check className="w-3.5 h-3.5" /> Resolve
                    </Button>
                  </div>
                </div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {alert.title}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{alert.detail}</p>
              </div>
            ))
          )}
        </div>
      </Card>

      {/* Tasks column */}
      <Card className="flex flex-col">
        <div className="mb-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-aqua-600" /> Operational Tasks
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {state.tasks.filter((t) => !t.completed).length} remaining ·{' '}
            {state.tasks.filter((t) => t.completed).length} completed
          </p>
        </div>

        <form onSubmit={handleAddTask} className="space-y-3 mb-5 p-3.5 rounded-xl bg-slate-50 dark:bg-navy-800/60 border border-slate-200/70 dark:border-slate-700/70">
          <FormField label="New Task">
            <input
              className={inputClass}
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="e.g., Clean biofilter drum screen on B1"
              required
            />
          </FormField>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <select
              className={selectClass}
              value={taskPond}
              onChange={(e) => setTaskPond(e.target.value)}
            >
              <option value="">General</option>
              {state.ponds.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code}
                </option>
              ))}
            </select>
            <select
              className={selectClass}
              value={taskPriority}
              onChange={(e) => setTaskPriority(e.target.value)}
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <input
              type="date"
              className={inputClass}
              value={taskDue}
              onChange={(e) => setTaskDue(e.target.value)}
            />
            <Button type="submit" className="w-full">
              <Plus className="w-4 h-4" /> Add
            </Button>
          </div>
        </form>

        <div className="space-y-2">
          {state.tasks.map((task) => {
            const pond = state.ponds.find((p) => p.id === task.pondId);
            return (
              <div
                key={task.id}
                className="flex items-start justify-between gap-3 p-3 rounded-xl border border-slate-200/70 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-navy-800/40 transition-colors"
              >
                <button
                  onClick={() => dispatch({ type: 'TOGGLE_TASK', payload: task.id })}
                  className="flex items-start gap-3 text-left flex-1 min-w-0"
                >
                  <div
                    className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                      task.completed
                        ? 'bg-emerald-500 border-emerald-500 text-white'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {task.completed && <Check className="w-3.5 h-3.5" />}
                  </div>
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-medium ${
                        task.completed
                          ? 'line-through text-slate-400'
                          : 'text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {task.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {pond ? `${pond.code} · ` : ''}
                      {task.assignee} · Due {formatDate(task.dueDate)}
                    </p>
                  </div>
                </button>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Badge
                    variant={
                      task.priority === 'high'
                        ? 'critical'
                        : task.priority === 'medium'
                          ? 'warning'
                          : 'neutral'
                    }
                  >
                    {task.priority}
                  </Badge>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="hover:text-rose-600"
                    onClick={() => dispatch({ type: 'DELETE_TASK', payload: task.id })}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
