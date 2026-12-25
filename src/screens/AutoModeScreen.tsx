import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  Copy,
  Power,
  RefreshCw,
  ShieldCheck,
  SkipForward,
  Trash2,
} from 'lucide-react';
import { useVpnApp } from '../context/VpnAppContext';
import { COUNTRY_RANDOM } from '../types/vpn';
import { AUTO_PROTOCOL_META } from '../lib/defaults';
import { formatNumber, formatSpeedMbps } from '../lib/format';
import { FlagBadge, ToggleSwitch } from '../components/Common';

export const AutoModeScreen: React.FC = () => {
  const {
    allVisibleServers,
    runState,
    settings,
    updateSettings,
    networkProfile,
    setNetworkProfile,
    startAutoMode,
    stopConnection,
    tryNextServer,
    logs,
    clearLogs,
    showToast,
    navigate,
  } = useVpnApp();

  const [countryOpen, setCountryOpen] = useState(false);

  const availableCountries = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of allVisibleServers) {
      const code = s.countryShort.toUpperCase();
      if (code && !map.has(code)) {
        map.set(code, s.countryLong);
      }
    }
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [allVisibleServers]);

  const selectedCountryName =
    settings.autoModeCountry === COUNTRY_RANDOM
      ? 'Random server (Best ranked)'
      : availableCountries.find(([c]) => c === settings.autoModeCountry)?.[1] ??
        settings.autoModeCountry;

  const isConnecting = runState.kind === 'connecting';
  const isConnected = runState.kind === 'connected';
  const isError = runState.kind === 'error';
  const canTryNext = isConnecting || isConnected || isError;

  const activeOrder =
    networkProfile === 'WIFI' ? settings.autoProtocolOrderWifi : settings.autoProtocolOrderMobile;

  const handleHeroClick = () => {
    if (isConnecting || isConnected) {
      stopConnection();
    } else {
      startAutoMode();
    }
  };

  const heroColor = isConnected
    ? 'var(--auto-connected)'
    : isConnecting
      ? 'var(--auto-connecting)'
      : isError
        ? 'var(--auto-error)'
        : 'var(--auto-disconnected)';

  const heroGlow = isConnected
    ? 'var(--auto-connected-glow)'
    : isConnecting
      ? 'var(--auto-connecting-glow)'
      : isError
        ? 'var(--auto-error-glow)'
        : 'var(--auto-disconnected-glow)';

  const stateTitle = isConnected
    ? 'Connected'
    : isConnecting
      ? 'Connecting…'
      : isError
        ? 'Connection Failed'
        : 'Disconnected';

  const stateSubtitle = isConnected
    ? runState.origin === 'AUTO_CONNECT'
      ? 'Started by Auto Connect'
      : runState.origin === 'AUTO_RECONNECT'
        ? 'Reconnected automatically'
        : 'Connected manually'
    : isConnecting
      ? 'Tap to stop'
      : isError
        ? 'Tap to retry'
        : 'Tap to connect automatically';

  const handleCopyLogs = async () => {
    if (logs.length === 0) return;
    try {
      await navigator.clipboard.writeText(logs.join('\n'));
      showToast('Auto Mode log copied', 'success');
    } catch {
      showToast('Could not copy log', 'error');
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-6 sm:py-8 flex flex-col items-center">
      {/* Network Profile Selector (Wi-Fi vs Mobile Data protocol order) */}
      <div className="w-full flex items-center justify-between gap-3 mb-4">
        <span className="text-xs font-medium text-[var(--on-surface-variant)]">
          Protocol profile
        </span>
        <div className="inline-flex rounded-xl bg-[var(--surface-variant)] p-1 border border-[var(--outline-subtle)]">
          <button
            type="button"
            onClick={() => setNetworkProfile('WIFI')}
            className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              networkProfile === 'WIFI'
                ? 'bg-[var(--surface)] text-[var(--on-surface)] shadow-sm'
                : 'text-[var(--on-surface-variant)] hover:text-[var(--on-surface)]'
            }`}
          >
            Wi-Fi
          </button>
          <button
            type="button"
            onClick={() => setNetworkProfile('MOBILE_DATA')}
            className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              networkProfile === 'MOBILE_DATA'
                ? 'bg-[var(--surface)] text-[var(--on-surface)] shadow-sm'
                : 'text-[var(--on-surface-variant)] hover:text-[var(--on-surface)]'
            }`}
          >
            Mobile Data
          </button>
        </div>
      </div>

      {/* Hero circular button matching AutoModeScreen.kt */}
      <div className="flex flex-col items-center mt-2">
        <div className="relative w-56 h-56 flex items-center justify-center">
          <div
            className={`absolute w-52 h-52 rounded-full transition-colors duration-200 ${
              isConnecting || isConnected ? 'animate-vpnm-breathe' : ''
            }`}
            style={{ backgroundColor: heroGlow }}
          />
          <div
            className="absolute w-44 h-44 rounded-full transition-colors duration-200"
            style={{
              background: `radial-gradient(circle, color-mix(in srgb, ${heroColor} 35%, transparent), color-mix(in srgb, ${heroColor} 12%, transparent))`,
            }}
          />
          <button
            type="button"
            onClick={handleHeroClick}
            aria-label={stateTitle}
            className="relative w-36 h-36 rounded-full flex items-center justify-center text-white shadow-xl transition-transform duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--primary)] cursor-pointer"
            style={{
              backgroundColor: heroColor,
              boxShadow: `0 12px 32px -6px ${heroGlow}`,
            }}
          >
            {isConnecting ? (
              <svg
                className="w-16 h-16 animate-vpnm-spin"
                viewBox="0 0 64 64"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  cx="32"
                  cy="32"
                  r="24"
                  stroke="rgba(255,255,255,0.22)"
                  strokeWidth="6"
                />
                <path
                  d="M32 8 A24 24 0 1 1 8.5 36.5"
                  stroke="#ffffff"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
              </svg>
            ) : isConnected ? (
              <ShieldCheck className="w-16 h-16" strokeWidth={2} />
            ) : isError ? (
              <RefreshCw className="w-14 h-14" strokeWidth={2.2} />
            ) : (
              <Power className="w-16 h-16" strokeWidth={2.1} />
            )}
          </button>
        </div>

        <h1
          className="font-display text-2xl font-bold mt-4 tracking-tight transition-colors"
          style={{ color: heroColor }}
        >
          {stateTitle}
        </h1>
        <p className="text-sm text-[var(--on-surface-variant)] mt-1 text-center">
          {stateSubtitle}
        </p>
      </div>

      {/* Try Next Server */}
      <button
        type="button"
        disabled={!canTryNext}
        onClick={tryNextServer}
        className="w-full h-13 mt-7 rounded-2xl bg-[var(--secondary-container)] text-[var(--on-secondary-container)] font-semibold text-sm flex items-center justify-center gap-2 transition-opacity hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
      >
        <SkipForward className="w-4.5 h-4.5" />
        Try next server
      </button>

      {/* Country selector dropdown */}
      <div className="relative w-full mt-2.5">
        <button
          type="button"
          onClick={() => setCountryOpen((o) => !o)}
          className="w-full h-13 px-4 rounded-2xl bg-[var(--surface)] border border-[var(--outline-subtle)] text-[var(--on-surface)] flex items-center justify-between gap-3 hover:border-[var(--outline)] transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <FlagBadge
              countryCode={settings.autoModeCountry === COUNTRY_RANDOM ? null : settings.autoModeCountry}
              size="sm"
            />
            <span className="text-sm font-semibold truncate">{selectedCountryName}</span>
          </span>
          <ChevronDown
            className={`w-4 h-4 shrink-0 text-[var(--on-surface-variant)] transition-transform ${
              countryOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {countryOpen && (
          <div className="absolute left-0 right-0 mt-1.5 z-30 max-h-64 overflow-y-auto rounded-2xl bg-[var(--surface)] border border-[var(--outline-subtle)] shadow-xl p-1.5">
            <button
              type="button"
              onClick={() => {
                updateSettings({ autoModeCountry: COUNTRY_RANDOM });
                setCountryOpen(false);
              }}
              className={`w-full px-3 py-2.5 rounded-xl flex items-center gap-2.5 text-sm text-left transition-colors cursor-pointer ${
                settings.autoModeCountry === COUNTRY_RANDOM
                  ? 'bg-[var(--primary-container)] text-[var(--on-primary-container)] font-semibold'
                  : 'hover:bg-[var(--surface-variant)] text-[var(--on-surface)]'
              }`}
            >
              <FlagBadge countryCode={null} size="sm" />
              <span>Random server (Best ranked)</span>
            </button>
            {availableCountries.map(([code, name]) => (
              <button
                key={code}
                type="button"
                onClick={() => {
                  updateSettings({ autoModeCountry: code });
                  setCountryOpen(false);
                }}
                className={`w-full px-3 py-2.5 rounded-xl flex items-center gap-2.5 text-sm text-left transition-colors cursor-pointer ${
                  settings.autoModeCountry === code
                    ? 'bg-[var(--primary-container)] text-[var(--on-primary-container)] font-semibold'
                    : 'hover:bg-[var(--surface-variant)] text-[var(--on-surface)]'
                }`}
              >
                <FlagBadge countryCode={code} size="sm" />
                <span className="truncate">{name}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Active protocol priority summary */}
      <div className="w-full mt-3 text-xs text-[var(--on-surface-variant)] flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
        <span>Priority ({networkProfile === 'WIFI' ? 'Wi-Fi' : 'Mobile'}):</span>
        {activeOrder.length > 0 ? (
          <span className="font-medium text-[var(--on-surface)]">
            {activeOrder.map((p) => AUTO_PROTOCOL_META[p].short).join(' → ')}
          </span>
        ) : (
          <button
            type="button"
            onClick={() => navigate('settings')}
            className="text-[var(--error)] font-medium underline cursor-pointer"
          >
            None enabled (configure in Settings)
          </button>
        )}
      </div>

      {/* Error card */}
      {isError && (
        <div className="w-full mt-5 rounded-2xl bg-[var(--error-container)]/85 text-[var(--on-error-container)] border border-[var(--error)]/30 p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-[var(--error)]" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium">{runState.message}</p>
            {runState.code === 'EMPTY_LIST' && (
              <button
                type="button"
                onClick={() => navigate('home')}
                className="mt-2 text-xs font-semibold underline cursor-pointer"
              >
                Go to server list
              </button>
            )}
          </div>
        </div>
      )}

      {/* Active server info card */}
      {(isConnecting || isConnected) && (
        <div className="w-full mt-5 rounded-2xl bg-[var(--surface)] border border-[var(--outline-subtle)] p-4.5">
          <div className="flex items-start gap-3">
            <FlagBadge countryCode={runState.server.countryShort} size="md" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display font-bold text-sm text-[var(--on-surface)] truncate">
                  {runState.server.hostName}
                </h3>
                {runState.protocol && (
                  <span className="text-xs font-semibold text-[var(--primary)] bg-[var(--surface-variant)] px-2 py-0.5 rounded-md whitespace-nowrap">
                    {runState.protocol.replace(/_/g, ' ')}
                  </span>
                )}
              </div>
              <p className="text-xs font-mono tabular-nums text-[var(--on-surface-variant)] mt-0.5">
                {runState.server.countryLong} · {runState.server.ip}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2.5 text-xs font-mono tabular-nums text-[var(--on-surface-variant)]">
                <span>Speed: {formatSpeedMbps(runState.server.speed)} Mbps</span>
                <span>
                  Ping: {runState.server.ping >= 0 ? `${runState.server.ping} ms` : '—'}
                </span>
                {isConnecting && (
                  <span>
                    Candidate {runState.attempt} / {formatNumber(runState.total)}
                  </span>
                )}
                {isConnected && <span>Assigned IP: {runState.assignedIp}</span>}
              </div>
            </div>
          </div>
          {isConnected && (
            <button
              type="button"
              onClick={() => navigate('status')}
              className="mt-3 text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer"
            >
              View live traffic report →
            </button>
          )}
        </div>
      )}

      {/* Auto-Reconnect toggle (lives on Auto Mode screen per VpnM v1.0.52) */}
      <div className="w-full mt-5 rounded-2xl bg-[var(--surface)] border border-[var(--outline-subtle)] px-5 py-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[var(--on-surface)]">
            Auto-Reconnect in Auto Mode
          </p>
          <p className="text-xs text-[var(--on-surface-variant)] mt-0.5">
            Automatically reconnect if the active tunnel drops unexpectedly.
          </p>
        </div>
        <ToggleSwitch
          checked={settings.autoReconnect}
          onChange={(next) => updateSettings({ autoReconnect: next })}
          label="Auto-Reconnect in Auto Mode"
        />
      </div>

      {/* Note about browser environment */}
      <p className="w-full mt-4 text-[11px] text-center text-[var(--on-surface-variant)]">
        Web client simulates tunnel state and traffic counters because browsers cannot create OS-level VPN interfaces. OpenVPN (.ovpn) and CSV exports are real files.
      </p>

      {/* Developer log panel (visible only when Developer Mode is enabled in Settings) */}
      {settings.developerMode && (
        <div className="w-full mt-5 rounded-2xl bg-[var(--surface)] border border-[var(--outline-subtle)] p-4">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <h3 className="font-display text-sm font-semibold text-[var(--on-surface)]">
              Auto Mode Log
            </h3>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void handleCopyLogs()}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[var(--primary)] rounded-lg hover:bg-[var(--surface-variant)] cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                Copy
              </button>
              <button
                type="button"
                onClick={clearLogs}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[var(--on-surface-variant)] rounded-lg hover:bg-[var(--surface-variant)] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            </div>
          </div>
          <div className="rounded-xl bg-[var(--bg)] border border-[var(--outline-subtle)] p-3 h-48 overflow-y-auto font-mono text-[11px] leading-relaxed text-[var(--on-surface-variant)]">
            {logs.length === 0 ? (
              <p className="italic opacity-70">No log entries yet.</p>
            ) : (
              logs.map((line, i) => (
                <div key={i} className="whitespace-pre-wrap break-all">
                  {line}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
