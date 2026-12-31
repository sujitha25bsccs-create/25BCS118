import {
  BarChart3,
  Bell,
  Boxes,
  ChevronLeft,
  ChevronRight,
  DollarSign,
  Droplets,
  FileText,
  Fish,
  HeartPulse,
  LayoutDashboard,
  Package,
  Receipt,
  Ruler,
  Scale,
  Settings,
  TrendingUp,
  Users,
  UtensilsCrossed,
  Waves,
  Wind,
  X,
} from 'lucide-react';
import { useFarm } from '../../context/FarmContext';

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { id: 'ponds', label: 'Ponds & Tanks', icon: Fish },
  { id: 'population', label: 'Population', icon: TrendingUp },
  { id: 'growth', label: 'Growth & Size', icon: Ruler },
  { id: 'oxygen', label: 'Oxygen Monitor', icon: Wind },
  { id: 'water-quality', label: 'Water Quality', icon: Droplets },
  { id: 'feeding', label: 'Feeding', icon: UtensilsCrossed },
  { id: 'health', label: 'Fish Health', icon: HeartPulse },
  { id: 'harvests', label: 'Harvests', icon: Scale },
  { id: 'expenses', label: 'Expenses', icon: Receipt },
  { id: 'profit-loss', label: 'Profit & Loss', icon: DollarSign },
  { id: 'fish-stock', label: 'Fish Stock', icon: Boxes },
  { id: 'inventory', label: 'Supplies & Feed', icon: Package },
  { id: 'alerts', label: 'Alerts & Tasks', icon: Bell, showBadge: true },
  { id: 'staff', label: 'Staff', icon: Users },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'reports', label: 'Reports & PDF', icon: FileText },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar({
  activePage,
  onNavigate,
  mobileOpen,
  onCloseMobile,
  collapsed = false,
  onToggleCollapse,
}) {
  const { state, alerts } = useFarm();
  const criticalCount = alerts.filter((a) => a.severity === 'critical' || a.severity === 'warning').length;
  const activeUnits = state.ponds.filter((p) => p.status !== 'maintenance').length;

  const renderContent = (isCompact = false) => (
    <div className="relative flex flex-col h-full bg-sidebar-gradient text-white overflow-hidden shadow-xl">
      {/* Decorative soft ocean & mint glow */}
      <div className="pointer-events-none absolute -top-20 -right-16 w-52 h-52 rounded-full bg-ocean-400/20 blur-3xl" />
      <div className="pointer-events-none absolute bottom-10 -left-16 w-48 h-48 rounded-full bg-mint-400/15 blur-3xl" />

      {/* Brand */}
      <div
        className={`relative flex items-center h-[72px] border-b border-white/10 shrink-0 ${
          isCompact ? 'justify-center px-2' : 'justify-between px-5'
        }`}
      >
        <button
          onClick={() => {
            onNavigate('dashboard');
            onCloseMobile();
          }}
          className="flex items-center gap-3 text-left group min-w-0"
          title="AquaFlow — FishFarm Aqua"
        >
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-mint-300 via-mint-400 to-ocean-400 text-ocean-950 flex items-center justify-center shadow-lg shadow-ocean-950/30 group-hover:scale-105 transition-transform shrink-0">
            <Waves className="w-5 h-5 stroke-[2.4]" />
          </div>
          {!isCompact && (
            <div className="min-w-0">
              <p className="text-base font-extrabold tracking-tight text-white leading-tight truncate">
                AquaFlow
              </p>
              <p className="text-[11px] font-semibold text-mint-300 tracking-wide leading-tight truncate">
                FishFarm Aqua
              </p>
            </div>
          )}
        </button>
        {!isCompact && (
          <button
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-xl text-white/70 hover:text-white hover:bg-white/10"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className={`relative flex-1 overflow-y-auto scrollbar-thin py-4 space-y-1 ${isCompact ? 'px-2' : 'px-3'}`}>
        {!isCompact && (
          <p className="px-3.5 pb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-sky-200/60">
            Farm Operations
          </p>
        )}
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                onNavigate(item.id);
                onCloseMobile();
              }}
              title={isCompact ? item.label : undefined}
              className={`relative w-full flex items-center rounded-xl text-sm font-medium transition-all duration-150 ${
                isCompact ? 'justify-center p-2.5' : 'gap-3 px-3.5 py-2.5'
              } ${
                isActive
                  ? 'bg-gradient-to-r from-mint-400 to-mint-300 text-ocean-950 font-bold shadow-mint'
                  : 'text-sky-100/85 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'stroke-[2.4]' : ''}`} />
              {!isCompact && <span className="flex-1 text-left truncate">{item.label}</span>}
              {item.showBadge && criticalCount > 0 && (
                isCompact ? (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-ocean-900" />
                ) : (
                  <span
                    className={`px-2 py-0.5 text-[11px] font-bold rounded-full tabular-nums ${
                      isActive
                        ? 'bg-ocean-950/15 text-ocean-950'
                        : 'bg-rose-500 text-white shadow-sm'
                    }`}
                  >
                    {criticalCount}
                  </span>
                )
              )}
            </button>
          );
        })}
      </nav>

      {/* Farm footer card / Collapse toggle */}
      <div className={`relative border-t border-white/10 shrink-0 ${isCompact ? 'p-2.5' : 'p-4 space-y-2.5'}`}>
        {!isCompact && (
          <div className="rounded-2xl bg-white/10 backdrop-blur-sm p-3.5 border border-white/15">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-white truncate">
                {state.settings.farmName}
              </p>
              <span className="w-2.5 h-2.5 rounded-full bg-mint-300 ring-4 ring-mint-400/25 shrink-0" />
            </div>
            <p className="text-[11px] text-sky-100/75 truncate mt-0.5">
              {state.settings.location}
            </p>
            <div className="mt-2.5 pt-2.5 border-t border-white/10 flex items-center justify-between text-[11px]">
              <span className="text-sky-100/80">Live status</span>
              <span className="font-bold text-mint-300 tabular-nums">
                {activeUnits}/{state.ponds.length} units online
              </span>
            </div>
          </div>
        )}

        {onToggleCollapse && (
          <button
            onClick={onToggleCollapse}
            className={`hidden lg:flex w-full items-center rounded-xl py-2 text-xs font-semibold text-sky-100/80 hover:text-white hover:bg-white/10 transition-colors ${
              isCompact ? 'justify-center px-2' : 'justify-center gap-2 px-3'
            }`}
            title={isCompact ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={isCompact ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCompact ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <>
                <ChevronLeft className="w-4 h-4" />
                <span>Collapse menu</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 h-screen sticky top-0 transition-[width] duration-200 ease-out ${
          collapsed ? 'w-[76px]' : 'w-[264px]'
        }`}
      >
        {renderContent(collapsed)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-ocean-950/60 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">
            {renderContent(false)}
          </div>
        </div>
      )}
    </>
  );
}
