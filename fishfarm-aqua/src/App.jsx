import { useEffect, useState } from 'react';
import { Waves } from 'lucide-react';
import { FarmProvider, useFarm } from './context/FarmContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppShell } from './components/layout/AppShell';
import { ToastContainer } from './components/ui/ToastContainer';
import { AuthPage } from './pages/AuthPage';
import { Dashboard } from './pages/Dashboard';
import { Ponds } from './pages/Ponds';
import { PondProfile } from './pages/PondProfile';
import { PopulationTracking } from './pages/PopulationTracking';
import { GrowthTracking } from './pages/GrowthTracking';
import { OxygenMonitor } from './pages/OxygenMonitor';
import { WaterQuality } from './pages/WaterQuality';
import { Feeding } from './pages/Feeding';
import { FishHealth } from './pages/FishHealth';
import { Harvests } from './pages/Harvests';
import { Expenses } from './pages/Expenses';
import { ProfitLoss } from './pages/ProfitLoss';
import { FishInventory } from './pages/FishInventory';
import { Inventory } from './pages/Inventory';
import { AlertsTasks } from './pages/AlertsTasks';
import { Staff } from './pages/Staff';
import { Analytics } from './pages/Analytics';
import { Reports } from './pages/Reports';
import { Settings } from './pages/Settings';

function AppContent() {
  const { user, isAuthenticated, initializing } = useAuth();
  const { setCloudSession } = useFarm();
  const [activePage, setActivePage] = useState('dashboard');
  const [profilePondId, setProfilePondId] = useState(null);

  useEffect(() => {
    if (user?.provider === 'firebase' && user?.farmId) {
      setCloudSession({ uid: user.id, farmId: user.farmId, provider: 'firebase' });
    } else {
      setCloudSession(null);
    }
  }, [user, setCloudSession]);

  const openPondProfile = (id) => {
    setProfilePondId(id);
    setActivePage('pond-profile');
  };

  if (initializing) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-ocean-600 to-mint-400 text-white flex items-center justify-center shadow-glow animate-pulse">
          <Waves className="w-7 h-7" />
        </div>
        <p className="text-sm font-semibold text-ocean-800 dark:text-sky-200">
          Securing AquaFlow session…
        </p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <>
        <AuthPage />
        <ToastContainer />
      </>
    );
  }

  const renderPage = () => {
    switch (activePage) {
      case 'ponds':
        return <Ponds onOpenProfile={openPondProfile} />;
      case 'pond-profile':
        return (
          <PondProfile
            pondId={profilePondId}
            onBack={() => setActivePage('ponds')}
            onSelectPond={(id) => setProfilePondId(id)}
          />
        );
      case 'population':
        return <PopulationTracking />;
      case 'growth':
        return <GrowthTracking />;
      case 'oxygen':
        return <OxygenMonitor />;
      case 'water-quality':
        return <WaterQuality />;
      case 'feeding':
        return <Feeding />;
      case 'health':
        return <FishHealth />;
      case 'harvests':
        return <Harvests />;
      case 'expenses':
        return <Expenses />;
      case 'profit-loss':
        return <ProfitLoss />;
      case 'fish-stock':
        return <FishInventory onOpenProfile={openPondProfile} />;
      case 'inventory':
        return <Inventory />;
      case 'alerts':
        return <AlertsTasks onNavigate={setActivePage} />;
      case 'staff':
        return <Staff onOpenProfile={openPondProfile} />;
      case 'analytics':
        return <Analytics />;
      case 'reports':
        return <Reports />;
      case 'settings':
        return <Settings />;
      case 'dashboard':
      default:
        return <Dashboard onNavigate={setActivePage} />;
    }
  };

  return (
    <AppShell activePage={activePage} onNavigate={setActivePage}>
      {renderPage()}
    </AppShell>
  );
}

export default function App() {
  return (
    <FarmProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </FarmProvider>
  );
}
