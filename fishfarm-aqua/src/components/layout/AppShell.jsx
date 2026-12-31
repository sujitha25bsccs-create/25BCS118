import { useState } from 'react';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { OxygenAlertBanner } from './OxygenAlertBanner';
import { NotificationCenter } from './NotificationCenter';
import { ToastContainer } from '../ui/ToastContainer';

export function AppShell({ activePage, onNavigate, children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  return (
    <div className="min-h-screen flex text-ocean-950 dark:text-slate-100">
      <Sidebar
        activePage={activePage === 'pond-profile' ? 'ponds' : activePage}
        onNavigate={onNavigate}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="flex-1 flex flex-col min-w-0">
        <Header
          activePage={activePage}
          onOpenMobile={() => setMobileOpen(true)}
          onOpenNotifications={() => setNotifOpen(true)}
        />
        <OxygenAlertBanner activePage={activePage} onNavigate={onNavigate} />
        <main className="flex-1 p-4 sm:p-7 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
      <NotificationCenter
        isOpen={notifOpen}
        onClose={() => setNotifOpen(false)}
        onNavigate={onNavigate}
      />
      <ToastContainer />
    </div>
  );
}
