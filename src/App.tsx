import React from 'react';
import {
  Activity,
  Info,
  RefreshCw,
  Server,
  Settings,
  X,
} from 'lucide-react';
import { VpnAppProvider, useVpnApp } from './context/VpnAppContext';
import type { NavRoute } from './types/vpn';
import { AutoModeScreen } from './screens/AutoModeScreen';
import { HomeScreen } from './screens/HomeScreen';
import { StatusScreen } from './screens/StatusScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { AboutScreen } from './screens/AboutScreen';
import { DetailScreen } from './screens/DetailScreen';
import { L2tpGuideScreen } from './screens/L2tpGuideScreen';

const NAV_ITEMS: { id: NavRoute; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'auto', label: 'Auto Mode', icon: RefreshCw },
  { id: 'home', label: 'Servers', icon: Server },
  { id: 'status', label: 'Status', icon: Activity },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'about', label: 'About', icon: Info },
];

const AppShell: React.FC = () => {
  const {
    route,
    navigate,
    selectedServer,
    l2tpServer,
    runState,
    toast,
    dismissToast,
  } = useVpnApp();

  const renderMain = () => {
    if (l2tpServer) return <L2tpGuideScreen server={l2tpServer} />;
    if (selectedServer) return <DetailScreen server={selectedServer} />;
    switch (route) {
      case 'home':
        return <HomeScreen />;
      case 'status':
        return <StatusScreen />;
      case 'settings':
        return <SettingsScreen />;
      case 'about':
        return <AboutScreen />;
      case 'auto':
      default:
        return <AutoModeScreen />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--on-bg)]">
      {/* Desktop Top Header (mirrors VpnM navigation bar across 5 routes) */}
      <header className="sticky top-0 z-40 h-15 bg-[var(--surface)]/95 backdrop-blur border-b border-[var(--outline-subtle)] px-4 sm:px-6 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => navigate('auto')}
          className="font-display font-bold text-base tracking-tight text-[var(--on-surface)] whitespace-nowrap shrink-0 flex items-center gap-2.5 cursor-pointer"
        >
          <img src="/ic_app_logo.png" alt="VpnM" className="w-7 h-7 rounded-lg" />
          <span>VpnM</span>
        </button>

        <nav className="hidden md:flex items-center gap-6" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const active = route === item.id && !selectedServer && !l2tpServer;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`text-sm font-medium whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'text-[var(--primary)] border-[var(--primary)]'
                    : 'text-[var(--on-surface-variant)] border-transparent hover:text-[var(--on-surface)]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => navigate(runState.kind === 'connected' ? 'status' : 'auto')}
          className="px-4 py-1.5 rounded-xl bg-[var(--primary)] text-[var(--on-primary)] text-xs font-semibold whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity cursor-pointer"
        >
          {runState.kind === 'connected'
            ? 'Connected'
            : runState.kind === 'connecting'
              ? 'Connecting…'
              : 'Auto Connect'}
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 pb-20 md:pb-8">{renderMain()}</main>

      {/* Mobile Bottom NavigationBar mirroring AppRoot.kt */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[var(--surface)] border-t border-[var(--outline-subtle)] grid grid-cols-5 px-1"
        aria-label="Bottom navigation"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = route === item.id && !selectedServer && !l2tpServer;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                active ? 'text-[var(--primary)]' : 'text-[var(--on-surface-variant)]'
              }`}
            >
              <span
                className={`px-3 py-1 rounded-full transition-colors ${
                  active ? 'bg-[var(--primary-container)] text-[var(--on-primary-container)]' : ''
                }`}
              >
                <Icon className="w-4.5 h-4.5" />
              </span>
              <span className="text-[10px] font-semibold truncate max-w-full px-1">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Snackbar / Toast */}
      {toast && (
        <div
          className={`fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-sm w-[calc(100%-2rem)] px-4 py-3 rounded-xl shadow-xl border flex items-center justify-between gap-3 text-sm font-medium ${
            toast.tone === 'error'
              ? 'bg-[var(--error-container)] text-[var(--on-error-container)] border-[var(--error)]/40'
              : toast.tone === 'success'
                ? 'bg-[var(--surface-elevated)] text-[var(--good-status)] border-[var(--outline-subtle)]'
                : 'bg-[var(--surface-elevated)] text-[var(--on-surface)] border-[var(--outline-subtle)]'
          }`}
          role="status"
        >
          <span className="min-w-0 break-words">{toast.text}</span>
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Dismiss notification"
            className="p-0.5 opacity-70 hover:opacity-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};

export function App() {
  return (
    <VpnAppProvider>
      <AppShell />
    </VpnAppProvider>
  );
}

export default App;
