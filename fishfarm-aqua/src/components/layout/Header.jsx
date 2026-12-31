import { Bell, Cloud, CloudOff, LogOut, Menu, Moon, RefreshCw, Sparkles, Sun } from 'lucide-react';
import { useFarm } from '../../context/FarmContext';
import { useAuth } from '../../context/AuthContext';
import { NAV_ITEMS } from './Sidebar';

export function Header({ activePage, onOpenMobile, onOpenNotifications }) {
  const { state, dispatch, unreadNotificationCount, syncStatus, notify } = useFarm();
  const { user, logout } = useAuth();
  const currentNav = NAV_ITEMS.find((n) => n.id === activePage);
  const isDark = state.settings.theme === 'dark';

  const displayName = user?.name || state.settings.manager;
  const roleLabel = user?.role === 'owner' ? 'Farm Owner' : user?.role === 'staff' ? 'Farm Staff' : 'Farm Manager';

  const toggleTheme = () => {
    dispatch({
      type: 'UPDATE_SETTINGS',
      payload: { theme: isDark ? 'light' : 'dark' },
    });
  };

  const handleLogout = () => {
    logout();
    notify('You have been signed out', 'info');
  };

  return (
    <header className="sticky top-0 z-30 h-16 sm:h-[72px] bg-white/85 dark:bg-navy-900/85 backdrop-blur-xl border-b border-sky-100/90 dark:border-slate-800 px-3.5 sm:px-6 lg:px-7 flex items-center justify-between gap-2.5 sm:gap-4 shadow-[0_2px_12px_-4px_rgba(2,123,189,0.06)]">
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        <button
          onClick={onOpenMobile}
          className="lg:hidden p-2 -ml-1 rounded-xl text-ocean-700 dark:text-sky-200 hover:bg-ocean-50 dark:hover:bg-navy-800 shrink-0"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-base sm:text-xl font-extrabold tracking-tight text-ocean-950 dark:text-white truncate">
              {activePage === 'pond-profile' ? 'Pond Profile' : currentNav?.label || 'Overview'}
            </h1>
            <span className="hidden md:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-mint-100 text-mint-800 dark:bg-mint-900/40 dark:text-mint-300 border border-mint-200/80 dark:border-mint-800/60">
              <Sparkles className="w-3 h-3" /> Live
            </span>
            <span
              className={`hidden xl:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                syncStatus === 'synced'
                  ? 'bg-ocean-50 text-ocean-700 border-sky-200 dark:bg-ocean-950/60 dark:text-sky-300 dark:border-ocean-800'
                  : syncStatus === 'syncing'
                    ? 'bg-sky-50 text-ocean-700 border-sky-200 dark:bg-navy-800 dark:text-sky-200'
                    : syncStatus === 'error'
                      ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300'
                      : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
              }`}
              title="Database sync status"
            >
              {syncStatus === 'synced' && <Cloud className="w-3 h-3 text-mint-600" />}
              {syncStatus === 'syncing' && <RefreshCw className="w-3 h-3 animate-spin" />}
              {syncStatus === 'error' && <CloudOff className="w-3 h-3" />}
              {syncStatus === 'local' && <CloudOff className="w-3 h-3" />}
              {syncStatus === 'synced'
                ? 'Firestore Synced'
                : syncStatus === 'syncing'
                  ? 'Syncing…'
                  : syncStatus === 'error'
                    ? 'Sync Error'
                    : 'Local Mode'}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 hidden sm:block truncate">
            {new Date().toLocaleDateString('en-US', {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          onClick={onOpenNotifications}
          className="relative p-2 sm:p-2.5 rounded-xl bg-ocean-50/70 dark:bg-navy-800 text-ocean-700 dark:text-sky-200 hover:bg-ocean-100 dark:hover:bg-slate-800 transition-colors border border-sky-100 dark:border-slate-700"
          aria-label="Open notifications"
          title="Notifications & Reminders"
        >
          <Bell className="w-4 h-4" />
          {unreadNotificationCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center tabular-nums ring-2 ring-white dark:ring-navy-900">
              {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
            </span>
          )}
        </button>

        <button
          onClick={toggleTheme}
          className="p-2 sm:p-2.5 rounded-xl bg-ocean-50/70 dark:bg-navy-800 text-ocean-700 dark:text-sky-200 hover:bg-ocean-100 dark:hover:bg-slate-800 transition-colors border border-sky-100 dark:border-slate-700"
          aria-label="Toggle theme"
          title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
        </button>

        <div className="hidden sm:flex items-center gap-2.5 pl-3 ml-1 border-l border-sky-100 dark:border-slate-700">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-ocean-600 to-mint-500 text-white font-bold text-xs flex items-center justify-center shadow-sm ring-2 ring-mint-100 dark:ring-mint-900/40">
            {displayName
              .split(' ')
              .map((p) => p[0])
              .join('')
              .slice(0, 2)
              .toUpperCase()}
          </div>
          <div className="text-left leading-tight">
            <p className="text-xs font-bold text-ocean-950 dark:text-slate-100">{displayName}</p>
            <p className="text-[11px] font-semibold text-mint-700 dark:text-mint-400">
              {roleLabel}
            </p>
          </div>
        </div>

        <button
          onClick={handleLogout}
          className="p-2 sm:p-2.5 rounded-xl bg-ocean-50/70 dark:bg-navy-800 text-ocean-700 dark:text-sky-200 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 dark:hover:bg-rose-950/50 dark:hover:text-rose-300 transition-colors border border-sky-100 dark:border-slate-700"
          aria-label="Sign out"
          title="Sign out"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
