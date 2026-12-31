import { useState } from 'react';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { OxygenAlertBanner } from './OxygenAlertBanner';
import { NotificationCenter } from './NotificationCenter';
import { MobileBottomNav } from './MobileBottomNav';
import { ToastContainer } from '../ui/ToastContainer';

export function AppShell({ activePage, onNavigate, children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <div className="min-h-screen flex text-ocean-950 dark:text-slate-100 overflow-x-clip">
      <Sidebar
        activePage={activePage === 'pond-profile' ? 'ponds' : activePage}
        onNavigate={onNavigate}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
      />
      <div className="flex-1 flex flex-col min-w-0">
        <Header
          activePage={activePage}
          onOpenMobile={() => setMobileOpen(true)}
          onOpenNotifications={() => setNotifOpen(true)}
        />
        <OxygenAlertBanner activePage={activePage} onNavigate={onNavigate} />
        <main className="flex-1 px-3.5 py-4 sm:px-6 sm:py-6 lg:px-7 lg:py-7 pb-24 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
      <MobileBottomNav
        activePage={activePage}
        onNavigate={onNavigate}
        onOpenMenu={() => setMobileOpen(true)}
      />
      <NotificationCenter
        isOpen={notifOpen}
        onClose={() => setNotifOpen(false)}
        onNavigate={onNavigate}
      />
      <ToastContainer />
    </div>
  );
}
