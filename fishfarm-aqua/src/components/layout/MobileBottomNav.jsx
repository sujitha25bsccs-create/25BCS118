import { Droplets, Fish, LayoutDashboard, Menu, Wind } from 'lucide-react';
import { useFarm } from '../../context/FarmContext';

const QUICK_TABS = [
  { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
  { id: 'ponds', label: 'Ponds', icon: Fish },
  { id: 'oxygen', label: 'Oxygen', icon: Wind, showOxygenAlert: true },
  { id: 'water-quality', label: 'Water', icon: Droplets },
];

export function MobileBottomNav({ activePage, onNavigate, onOpenMenu }) {
  const { activeOxygenAlerts, unreadNotificationCount } = useFarm();
  const normalizedActive = activePage === 'pond-profile' ? 'ponds' : activePage;

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 inset-x-0 z-40 lg:hidden bg-white/95 dark:bg-navy-900/95 backdrop-blur-xl border-t border-sky-100 dark:border-slate-800 shadow-[0_-6px_24px_-8px_rgba(3,98,153,0.14)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-16 px-1">
        {QUICK_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = normalizedActive === tab.id;
          const hasOxAlert = tab.showOxygenAlert && activeOxygenAlerts.length > 0;
          return (
            <button
              key={tab.id}
              onClick={() => onNavigate(tab.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl my-1 mx-0.5 transition-all active:scale-95 ${
                isActive
                  ? 'text-ocean-700 dark:text-mint-300'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {isActive && (
                <span className="absolute top-0 w-8 h-1 rounded-full bg-gradient-to-r from-ocean-500 to-mint-400" />
              )}
              <div
                className={`relative p-1.5 rounded-xl transition-colors ${
                  isActive ? 'bg-ocean-50 dark:bg-ocean-950/70' : ''
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.4]' : ''}`} />
                {hasOxAlert && (
                  <span className="absolute top-0.5 right-0.5 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-white dark:ring-navy-900 animate-pulse" />
                )}
              </div>
              <span className={`text-[10px] leading-none ${isActive ? 'font-extrabold' : 'font-semibold'}`}>
                {tab.label}
              </span>
            </button>
          );
        })}

        <button
          onClick={onOpenMenu}
          className="relative flex flex-col items-center justify-center gap-0.5 rounded-xl my-1 mx-0.5 text-slate-500 dark:text-slate-400 active:scale-95 transition-all"
          aria-label="Open full navigation menu"
        >
          <div className="relative p-1.5 rounded-xl">
            <Menu className="w-5 h-5" />
            {unreadNotificationCount > 0 && (
              <span className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-mint-500 ring-2 ring-white dark:ring-navy-900" />
            )}
          </div>
          <span className="text-[10px] font-semibold leading-none">More</span>
        </button>
      </div>
    </nav>
  );
}
