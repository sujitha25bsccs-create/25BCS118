import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BellRing,
  CheckCheck,
  HeartPulse,
  Package,
  RotateCcw,
  Scale,
  Wrench,
  X,
} from 'lucide-react';
import { useFarm } from '../../context/FarmContext';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

const FILTER_TABS = [
  { id: 'all', label: 'All' },
  { id: 'alerts', label: 'Pond Alerts' },
  { id: 'maintenance', label: 'Maintenance' },
  { id: 'health', label: 'Health' },
  { id: 'stock', label: 'Stock' },
];

const GROUP_ICON = {
  alerts: AlertTriangle,
  maintenance: Wrench,
  health: HeartPulse,
  stock: Package,
  harvest: Scale,
};

export function NotificationCenter({ isOpen, onClose, onNavigate }) {
  const { state, dispatch, notifications, unreadNotificationCount, notify } = useFarm();
  const [tab, setTab] = useState('all');

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.addEventListener('keydown', onKey);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  const filtered = useMemo(() => {
    if (tab === 'all') return notifications;
    return notifications.filter((n) => n.group === tab);
  }, [notifications, tab]);

  if (!isOpen) return null;

  const browserSupported = typeof window !== 'undefined' && 'Notification' in window;
  const pushEnabled =
    Boolean(state.settings.browserNotifications) &&
    browserSupported &&
    Notification.permission === 'granted';

  const handleToggleBrowserPush = async () => {
    if (!browserSupported) {
      notify('Browser desktop notifications are not supported here', 'error');
      return;
    }
    if (pushEnabled) {
      dispatch({ type: 'UPDATE_SETTINGS', payload: { browserNotifications: false } });
      notify('Desktop notifications turned off', 'info');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      dispatch({ type: 'UPDATE_SETTINGS', payload: { browserNotifications: true } });
      notify('Desktop push notifications enabled!');
      new Notification('AquaFlow Notifications Active', {
        body: 'You will receive automatic alerts for pond issues and maintenance reminders.',
      });
    } else {
      notify('Notification permission was blocked by browser settings', 'error');
    }
  };

  const handleInspect = (item) => {
    dispatch({ type: 'MARK_NOTIF_READ', payload: item.id });
    onNavigate(item.targetPage || 'dashboard');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-ocean-950/50 backdrop-blur-sm"
        onClick={onClose}
      />
      <aside className="relative z-10 w-full max-w-md bg-white dark:bg-navy-900 h-full shadow-2xl flex flex-col border-l border-sky-100 dark:border-slate-800">
        {/* Header */}
        <div className="relative overflow-hidden bg-hero-gradient text-white px-5 py-5 shrink-0">
          <div className="pointer-events-none absolute -top-12 -right-12 w-40 h-40 rounded-full bg-mint-300/20 blur-2xl" />
          <div className="relative flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold flex items-center gap-2">
                <Bell className="w-5 h-5 text-mint-300" />
                Notifications
                {unreadNotificationCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-mint-400 text-ocean-950 tabular-nums">
                    {unreadNotificationCount} new
                  </span>
                )}
              </h2>
              <p className="text-xs text-sky-100/90 mt-0.5">
                Automatic pond alerts &amp; maintenance reminders
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl text-white/80 hover:text-white hover:bg-white/15"
              aria-label="Close notifications"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="relative flex items-center justify-between gap-2 mt-4">
            <button
              onClick={handleToggleBrowserPush}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                pushEnabled
                  ? 'bg-mint-400 text-ocean-950 border-mint-300'
                  : 'bg-white/15 text-white border-white/25 hover:bg-white/25'
              }`}
            >
              <BellRing className="w-3.5 h-3.5" />
              {pushEnabled ? 'Desktop Push On' : 'Enable Desktop Push'}
            </button>

            <div className="flex items-center gap-1.5">
              {unreadNotificationCount > 0 && (
                <button
                  onClick={() => {
                    dispatch({
                      type: 'MARK_ALL_NOTIFS_READ',
                      payload: notifications.map((n) => n.id),
                    });
                    notify('All notifications marked as read', 'info');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-white/15 hover:bg-white/25 text-white border border-white/20"
                >
                  <CheckCheck className="w-3.5 h-3.5" /> Read all
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="px-4 py-2.5 border-b border-sky-100 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto scrollbar-thin shrink-0 bg-ocean-50/40 dark:bg-navy-900">
          {FILTER_TABS.map((t) => {
            const count =
              t.id === 'all'
                ? notifications.length
                : notifications.filter((n) => n.group === t.id).length;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                  tab === t.id
                    ? 'bg-ocean-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-ocean-50 dark:hover:bg-navy-800'
                }`}
              >
                {t.label} <span className="opacity-75 tabular-nums ml-0.5">({count})</span>
              </button>
            );
          })}
        </div>

        {/* Notification List */}
        <div className="flex-1 overflow-y-auto scrollbar-thin p-4 space-y-2.5">
          {filtered.length === 0 ? (
            <div className="py-16 text-center px-4">
              <Bell className="w-10 h-10 text-ocean-200 dark:text-slate-700 mx-auto mb-2" />
              <p className="text-sm font-bold text-ocean-950 dark:text-white">All caught up!</p>
              <p className="text-xs text-slate-500 mt-0.5">
                No active alerts or reminders in this category.
              </p>
            </div>
          ) : (
            filtered.map((item) => {
              const Icon = GROUP_ICON[item.group] || Bell;
              return (
                <div
                  key={item.id}
                  className={`group p-3.5 rounded-2xl border transition-all ${
                    !item.read
                      ? item.severity === 'critical'
                        ? 'bg-rose-50/70 dark:bg-rose-950/35 border-rose-200 dark:border-rose-800'
                        : item.severity === 'warning'
                          ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800'
                          : 'bg-ocean-50/60 dark:bg-navy-800/80 border-sky-200/80 dark:border-ocean-800'
                      : 'bg-white dark:bg-navy-900 border-slate-200/70 dark:border-slate-800 opacity-75'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2">
                      {!item.read && (
                        <span className="w-2 h-2 rounded-full bg-ocean-600 dark:bg-mint-400 shrink-0" />
                      )}
                      <Icon className="w-3.5 h-3.5 text-ocean-700 dark:text-sky-300 shrink-0" />
                      <Badge variant={item.severity} dot>
                        {item.category}
                      </Badge>
                    </div>
                    <button
                      onClick={() => dispatch({ type: 'DISMISS_NOTIF', payload: item.id })}
                      className="text-slate-400 hover:text-rose-600 p-0.5 rounded"
                      title="Dismiss"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <p className="text-xs font-extrabold text-ocean-950 dark:text-white leading-snug">
                    {item.title}
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 leading-snug">
                    {item.detail}
                  </p>

                  <div className="flex items-center justify-end gap-2 mt-2.5">
                    {!item.read && (
                      <button
                        onClick={() => dispatch({ type: 'MARK_NOTIF_READ', payload: item.id })}
                        className="text-[11px] font-semibold text-slate-500 hover:text-ocean-700"
                      >
                        Mark read
                      </button>
                    )}
                    <button
                      onClick={() => handleInspect(item)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-ocean-700 dark:text-mint-300 hover:underline"
                    >
                      Open <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-sky-100 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0 bg-ocean-50/30 dark:bg-navy-900">
          {(state.dismissedNotifications || []).length > 0 ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                dispatch({ type: 'RESTORE_NOTIFS' });
                notify('Restored all dismissed notifications', 'info');
              }}
            >
              <RotateCcw className="w-3.5 h-3.5" /> Restore dismissed (
              {state.dismissedNotifications.length})
            </Button>
          ) : (
            <span className="text-[11px] text-slate-400">Auto-updating live</span>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              onNavigate('alerts');
              onClose();
            }}
          >
            Alerts &amp; Tasks
          </Button>
        </div>
      </aside>
    </div>
  );
}
