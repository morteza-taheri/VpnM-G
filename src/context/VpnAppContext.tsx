import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_EMERGENCY_SOURCE_URL,
  CURRENT_APP_VERSION_CODE,
  COUNTRY_RANDOM,
  type AppSettings,
  type AutoModeProtocol,
  type AutoModeRunState,
  type ConnectionOrigin,
  type EmergencySource,
  type ManualProtocol,
  type NavRoute,
  type NetworkProfile,
  type ServerHistoryEntry,
  type TrafficStats,
  type UpdateManifest,
  type VpnServer,
} from '../types/vpn';
import { DEFAULT_EXCLUDED_APPS, DEFAULT_SETTINGS } from '../lib/defaults';
import {
  exportServersToCsv,
  hasOpenVpnProfile,
  parseCsvServers,
  serverIdentity,
  type CsvImportResult,
} from '../lib/csv';
import { downloadTextFile, todayKey } from '../lib/format';

const STORAGE_KEYS = {
  settings: 'vpnm.settings.v1',
  favourites: 'vpnm.favourites.v1',
  deleted: 'vpnm.deleted.v1',
  manualServers: 'vpnm.manualServers.v1',
  emergencySources: 'vpnm.emergencySources.v1',
  excludedApps: 'vpnm.excludedApps.v1',
  traffic: 'vpnm.traffic.v1',
  history: 'vpnm.history.v1',
  lastConnection: 'vpnm.lastConnection.v1',
  lastUpdatedAt: 'vpnm.lastUpdatedAt.v1',
  logs: 'vpnm.logs.v1',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, val: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // Ignore quota errors in ephemeral sandboxes
  }
}

function isProtocolUsableOnServer(server: VpnServer, protocol: AutoModeProtocol): boolean {
  switch (protocol) {
    case 'SOFTETHER_UDP':
      return server.seUdpSupported || server.seUdpPort > 0;
    case 'SOFTETHER_TCP':
      return server.seTcpPort > 0;
    case 'OPENVPN_UDP':
      return server.openVpnUdpPort > 0 && hasOpenVpnProfile(server);
    case 'OPENVPN_TCP':
      return server.openVpnTcpPort > 0 && hasOpenVpnProfile(server);
    case 'MS_SSTP':
      return server.sstpSupported && (server.sstpPort > 0 || Boolean(server.sstpHostname));
    default:
      return false;
  }
}

function firstUsableProtocol(server: VpnServer, order: AutoModeProtocol[]): AutoModeProtocol | null {
  for (const proto of order) {
    if (isProtocolUsableOnServer(server, proto)) return proto;
  }
  return null;
}

function randomAssignedIp(): string {
  return `10.211.${Math.floor(Math.random() * 200) + 10}.${Math.floor(Math.random() * 240) + 2}`;
}

export type ToastMessage = { id: number; text: string; tone?: 'default' | 'error' | 'success' };

export type UpdateCheckDecision =
  | { status: 'up-to-date'; manifest: UpdateManifest }
  | { status: 'update-available'; manifest: UpdateManifest }
  | { status: 'error'; message: string };

interface VpnAppContextValue {
  // Navigation
  route: NavRoute;
  navigate: (next: NavRoute) => void;
  selectedServer: VpnServer | null;
  openServerDetail: (server: VpnServer) => void;
  closeServerDetail: () => void;
  l2tpServer: VpnServer | null;
  openL2tpGuide: (server: VpnServer) => void;
  closeL2tpGuide: () => void;

  // Data
  servers: VpnServer[];
  allVisibleServers: VpnServer[];
  manualServers: VpnServer[];
  favourites: Set<string>;
  lastUpdatedAt: number;
  isLoadingServers: boolean;
  serverLoadError: string | null;
  discoveryStage: string;
  refreshServers: (isUserInitiated?: boolean) => Promise<void>;
  toggleFavourite: (hostName: string) => void;
  deleteServer: (server: VpnServer) => void;
  purgeCollectedServers: () => void;
  exportServerCsv: (server: VpnServer) => string;
  downloadServerCsv: (server: VpnServer) => void;
  importCsvText: (raw: string) => CsvImportResult;
  removeManualServer: (identity: string) => void;

  // Settings & preferences
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  networkProfile: NetworkProfile;
  setNetworkProfile: (profile: NetworkProfile) => void;
  emergencySources: EmergencySource[];
  addEmergencySource: (label: string, url: string) => void;
  toggleEmergencySource: (id: string) => void;
  removeEmergencySource: (id: string) => void;
  excludedApps: string[];
  toggleExcludedApp: (pkg: string) => void;
  addCustomExcludedApp: (pkg: string) => void;
  clearTransientCache: () => void;

  // Auto Mode & Tunnel State
  runState: AutoModeRunState;
  lastConnection: VpnServer | null;
  lastProtocol: ManualProtocol | null;
  traffic: TrafficStats;
  clearStatistics: () => void;
  history: ServerHistoryEntry[];
  clearHistory: () => void;
  logs: string[];
  appendLog: (line: string) => void;
  clearLogs: () => void;
  startAutoMode: () => void;
  stopConnection: () => void;
  tryNextServer: () => void;
  connectManual: (server: VpnServer, protocol: ManualProtocol) => void;

  // OpenVPN profile download (real .ovpn export when embedded config exists)
  downloadOvpnProfile: (server: VpnServer, preferredProto?: 'tcp' | 'udp') => boolean;

  // Updates & Toasts
  checkForUpdates: () => Promise<UpdateCheckDecision>;
  updateBanner: UpdateManifest | null;
  dismissUpdateBanner: () => void;
  toast: ToastMessage | null;
  showToast: (text: string, tone?: 'default' | 'error' | 'success') => void;
  dismissToast: () => void;
}

const VpnAppContext = createContext<VpnAppContextValue | null>(null);

const initialTraffic = (): TrafficStats => ({
  downloadSpeedBps: 0,
  uploadSpeedBps: 0,
  sessionDownloadBytes: 0,
  sessionUploadBytes: 0,
  todayKey: todayKey(),
  todayDownloadBytes: 0,
  todayUploadBytes: 0,
  totalDownloadBytes: 0,
  totalUploadBytes: 0,
});

const DEFAULT_EMERGENCY_SOURCES: EmergencySource[] = [
  {
    id: 'default-vpnm-csv',
    label: 'VpnM Official Emergency Feed',
    url: DEFAULT_EMERGENCY_SOURCE_URL,
    enabled: false, // Seeded disabled by default matching README
    lastFetchedAt: null,
    lastStatus: 'Disabled by default',
  },
];

export const VpnAppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<AppSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...readJson<Partial<AppSettings>>(STORAGE_KEYS.settings, {}),
  }));

  const [route, setRoute] = useState<NavRoute>(() => {
    const s = { ...DEFAULT_SETTINGS, ...readJson<Partial<AppSettings>>(STORAGE_KEYS.settings, {}) };
    if (s.startupScreen === 1) return 'home';
    if (s.startupScreen === 2 && readJson<VpnServer | null>(STORAGE_KEYS.lastConnection, null)) {
      return 'status';
    }
    return 'auto';
  });

  const [selectedServer, setSelectedServer] = useState<VpnServer | null>(null);
  const [l2tpServer, setL2tpServer] = useState<VpnServer | null>(null);

  const [collectedServers, setCollectedServers] = useState<VpnServer[]>([]);
  const [manualServers, setManualServers] = useState<VpnServer[]>(() =>
    readJson<VpnServer[]>(STORAGE_KEYS.manualServers, []),
  );
  const [favourites, setFavourites] = useState<Set<string>>(
    () => new Set(readJson<string[]>(STORAGE_KEYS.favourites, [])),
  );
  const [deletedKeys, setDeletedKeys] = useState<Set<string>>(
    () => new Set(readJson<string[]>(STORAGE_KEYS.deleted, [])),
  );
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number>(() =>
    readJson<number>(STORAGE_KEYS.lastUpdatedAt, 0),
  );
  const [isLoadingServers, setIsLoadingServers] = useState<boolean>(false);
  const [serverLoadError, setServerLoadError] = useState<string | null>(null);
  const [discoveryStage, setDiscoveryStage] = useState<string>('');

  const [emergencySources, setEmergencySources] = useState<EmergencySource[]>(() =>
    readJson<EmergencySource[]>(STORAGE_KEYS.emergencySources, DEFAULT_EMERGENCY_SOURCES),
  );
  const [excludedApps, setExcludedApps] = useState<string[]>(() =>
    readJson<string[]>(
      STORAGE_KEYS.excludedApps,
      DEFAULT_EXCLUDED_APPS.map((a) => a.pkg),
    ),
  );

  const [networkProfile, setNetworkProfile] = useState<NetworkProfile>('WIFI');
  const [runState, setRunState] = useState<AutoModeRunState>({ kind: 'disconnected' });
  const [lastConnection, setLastConnection] = useState<VpnServer | null>(() =>
    readJson<VpnServer | null>(STORAGE_KEYS.lastConnection, null),
  );
  const [lastProtocol, setLastProtocol] = useState<ManualProtocol | null>(null);
  const [traffic, setTraffic] = useState<TrafficStats>(() => {
    const saved = readJson<TrafficStats>(STORAGE_KEYS.traffic, initialTraffic());
    const today = todayKey();
    if (saved.todayKey !== today) {
      return {
        ...saved,
        todayKey: today,
        todayDownloadBytes: 0,
        todayUploadBytes: 0,
        downloadSpeedBps: 0,
        uploadSpeedBps: 0,
        sessionDownloadBytes: 0,
        sessionUploadBytes: 0,
      };
    }
    return {
      ...saved,
      downloadSpeedBps: 0,
      uploadSpeedBps: 0,
      sessionDownloadBytes: 0,
      sessionUploadBytes: 0,
    };
  });
  const [history, setHistory] = useState<ServerHistoryEntry[]>(() =>
    readJson<ServerHistoryEntry[]>(STORAGE_KEYS.history, []),
  );
  const [logs, setLogs] = useState<string[]>(() => readJson<string[]>(STORAGE_KEYS.logs, []));
  const [updateBanner, setUpdateBanner] = useState<UpdateManifest | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const connectTimerRef = useRef<number | null>(null);
  const trafficTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const triedKeysRef = useRef<Set<string>>(new Set());
  const toastIdRef = useRef(0);

  const showToast = useCallback((text: string, tone: 'default' | 'error' | 'success' = 'default') => {
    const id = ++toastIdRef.current;
    setToast({ id, text, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3400);
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  const appendLog = useCallback((line: string) => {
    const stamp = new Date().toLocaleTimeString([], { hour12: false });
    const formatted = `[${stamp}] ${line}`;
    setLogs((prev) => {
      const next = [...prev.slice(-199), formatted];
      writeJson(STORAGE_KEYS.logs, next);
      return next;
    });
  }, []);

  const clearLogs = useCallback(() => {
    setLogs([]);
    writeJson(STORAGE_KEYS.logs, []);
  }, []);

  // Apply theme class to <html>
  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const isDark =
        settings.theme === 2 ||
        (settings.theme === 0 && window.matchMedia('(prefers-color-scheme: dark)').matches);
      root.classList.toggle('dark', isDark);
    };
    apply();
    if (settings.theme === 0) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [settings.theme]);

  // Apply language direction (Persian RTL support)
  useEffect(() => {
    document.documentElement.dir = settings.language === 'fa' ? 'rtl' : 'ltr';
    document.documentElement.lang = settings.language === 'fa' ? 'fa' : 'en';
  }, [settings.language]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      writeJson(STORAGE_KEYS.settings, next);
      return next;
    });
  }, []);

  // Load initial bundled Servers.csv snapshot
  const refreshServers = useCallback(
    async (isUserInitiated = false) => {
      setIsLoadingServers(true);
      setServerLoadError(null);
      setDiscoveryStage('Reading VPN Gate directory snapshot…');
      try {
        const res = await fetch('/Servers.csv', { cache: isUserInitiated ? 'reload' : 'default' });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        setDiscoveryStage('Parsing extended RFC-4180 server schema…');
        const text = await res.text();
        const parsed = parseCsvServers(text, { sourceTag: 'merged', ignoreByteCap: true });
        if (!parsed.ok) {
          throw new Error(parsed.detail);
        }
        setCollectedServers(parsed.servers);
        const now = Date.now();
        setLastUpdatedAt(now);
        writeJson(STORAGE_KEYS.lastUpdatedAt, now);
        appendLog(
          `[COLLECTOR] Loaded ${parsed.servers.length} servers (${parsed.rejectedCount} rejected) from Servers.csv`,
        );
        if (isUserInitiated) {
          showToast(`Updated ${parsed.servers.length} servers`, 'success');
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to load server list';
        setServerLoadError(msg);
        appendLog(`[COLLECTOR] Refresh failed: ${msg}`);
        if (isUserInitiated) {
          showToast(`Refresh failed: ${msg}`, 'error');
        }
      } finally {
        setIsLoadingServers(false);
        setDiscoveryStage('');
      }
    },
    [appendLog, showToast],
  );

  useEffect(() => {
    void refreshServers(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Check for updates once silently
  const checkForUpdates = useCallback(async (): Promise<UpdateCheckDecision> => {
    try {
      const res = await fetch('/version.json', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const manifest = (await res.json()) as UpdateManifest;
      if (manifest.versionCode > CURRENT_APP_VERSION_CODE) {
        return { status: 'update-available', manifest };
      }
      return { status: 'up-to-date', manifest };
    } catch (err) {
      return { status: 'error', message: err instanceof Error ? err.message : 'Network error' };
    }
  }, []);

  useEffect(() => {
    void checkForUpdates().then((decision) => {
      if (decision.status === 'update-available') {
        setUpdateBanner(decision.manifest);
      }
    });
  }, [checkForUpdates]);

  // Combined visible server list honoring deleted tombstones, excludeRussia, and retention cap
  const allVisibleServers = useMemo(() => {
    const mergedMap = new Map<string, VpnServer>();
    for (const s of collectedServers) {
      const id = serverIdentity(s);
      if (deletedKeys.has(id)) continue;
      if (settings.excludeRussia && s.countryShort.toUpperCase() === 'RU' && !favourites.has(s.hostName)) {
        continue;
      }
      mergedMap.set(id, s);
    }
    for (const m of manualServers) {
      const id = serverIdentity(m);
      if (deletedKeys.has(id)) continue;
      mergedMap.set(id, { ...m, isManual: true });
    }
    const list = Array.from(mergedMap.values());
    // Protect manual and starred servers from cap pruning
    const protectedItems = list.filter((s) => s.isManual || favourites.has(s.hostName));
    const regularItems = list
      .filter((s) => !s.isManual && !favourites.has(s.hostName))
      .sort((a, b) => (b.qualityScore ?? 0) - (a.qualityScore ?? 0) || b.score - a.score);
    const remainingCap = Math.max(0, settings.serverListCap - protectedItems.length);
    return [...protectedItems, ...regularItems.slice(0, remainingCap)];
  }, [collectedServers, manualServers, deletedKeys, settings.excludeRussia, settings.serverListCap, favourites]);

  const toggleFavourite = useCallback((hostName: string) => {
    setFavourites((prev) => {
      const next = new Set(prev);
      if (next.has(hostName)) next.delete(hostName);
      else next.add(hostName);
      writeJson(STORAGE_KEYS.favourites, Array.from(next));
      return next;
    });
  }, []);

  const deleteServer = useCallback(
    (server: VpnServer) => {
      const id = serverIdentity(server);
      setDeletedKeys((prev) => {
        const next = new Set(prev);
        next.add(id);
        writeJson(STORAGE_KEYS.deleted, Array.from(next));
        return next;
      });
      if (server.isManual) {
        setManualServers((prev) => {
          const next = prev.filter((m) => serverIdentity(m) !== id);
          writeJson(STORAGE_KEYS.manualServers, next);
          return next;
        });
      }
      showToast(`Removed ${server.hostName}`);
    },
    [showToast],
  );

  const removeManualServer = useCallback((identity: string) => {
    setManualServers((prev) => {
      const next = prev.filter((m) => serverIdentity(m) !== identity);
      writeJson(STORAGE_KEYS.manualServers, next);
      return next;
    });
  }, []);

  const purgeCollectedServers = useCallback(() => {
    setCollectedServers([]);
    setDeletedKeys(new Set());
    writeJson(STORAGE_KEYS.deleted, []);
    setLastUpdatedAt(0);
    writeJson(STORAGE_KEYS.lastUpdatedAt, 0);
    appendLog('[STORE] Purged collected server records (manual & favourites preserved)');
    showToast('Collected servers purged. Refresh to reload.');
  }, [appendLog, showToast]);

  const exportServerCsv = useCallback((server: VpnServer) => exportServersToCsv([server]), []);

  const downloadServerCsv = useCallback(
    (server: VpnServer) => {
      const csv = exportServersToCsv([server]);
      const safeName = (server.hostName || server.ip).replace(/[^a-zA-Z0-9._-]/g, '_');
      downloadTextFile(`${safeName}.csv`, csv, 'text/csv;charset=utf-8');
      showToast(`Exported ${safeName}.csv`, 'success');
    },
    [showToast],
  );

  const importCsvText = useCallback(
    (raw: string): CsvImportResult => {
      const result = parseCsvServers(raw, { sourceTag: 'manual_import', isManual: true });
      if (result.ok) {
        const quota = Math.max(10, Math.floor(settings.serverListCap / 2));
        setManualServers((prev) => {
          const map = new Map<string, VpnServer>();
          for (const item of prev) map.set(serverIdentity(item), item);
          for (const item of result.servers) map.set(serverIdentity(item), item);
          const merged = Array.from(map.values()).slice(0, quota);
          writeJson(STORAGE_KEYS.manualServers, merged);
          return merged;
        });
        appendLog(
          `[MANUAL_IMPORT] Imported ${result.servers.length} server(s) (${result.format}, rejected=${result.rejectedCount})`,
        );
      }
      return result;
    },
    [appendLog, settings.serverListCap],
  );

  const addEmergencySource = useCallback((label: string, url: string) => {
    const cleanUrl = url.trim();
    if (!cleanUrl) return;
    const entry: EmergencySource = {
      id: `src-${Date.now()}`,
      label: label.trim() || cleanUrl,
      url: cleanUrl,
      enabled: false,
      lastFetchedAt: null,
      lastStatus: 'Added (disabled)',
    };
    setEmergencySources((prev) => {
      const next = [...prev, entry];
      writeJson(STORAGE_KEYS.emergencySources, next);
      return next;
    });
  }, []);

  const toggleEmergencySource = useCallback((id: string) => {
    setEmergencySources((prev) => {
      const next = prev.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s));
      writeJson(STORAGE_KEYS.emergencySources, next);
      return next;
    });
  }, []);

  const removeEmergencySource = useCallback((id: string) => {
    setEmergencySources((prev) => {
      const next = prev.filter((s) => s.id !== id);
      writeJson(STORAGE_KEYS.emergencySources, next);
      return next;
    });
  }, []);

  const toggleExcludedApp = useCallback((pkg: string) => {
    setExcludedApps((prev) => {
      const next = prev.includes(pkg) ? prev.filter((p) => p !== pkg) : [...prev, pkg];
      writeJson(STORAGE_KEYS.excludedApps, next);
      return next;
    });
  }, []);

  const addCustomExcludedApp = useCallback((pkg: string) => {
    const clean = pkg.trim();
    if (!clean || clean.includes(' ')) return;
    setExcludedApps((prev) => {
      if (prev.includes(clean)) return prev;
      const next = [...prev, clean];
      writeJson(STORAGE_KEYS.excludedApps, next);
      return next;
    });
  }, []);

  const clearTransientCache = useCallback(() => {
    showToast('Transient cache cleared. Server list & settings kept.', 'success');
    appendLog('[CACHE] Cleared transient cache (database & preferences untouched)');
  }, [appendLog, showToast]);

  const recordOutcome = useCallback(
    (server: VpnServer, protocol: ManualProtocol, success: boolean, durationSec = 0) => {
      const key = serverIdentity(server);
      setHistory((prev) => {
        const existingIdx = prev.findIndex(
          (h) => h.serverKey === key && h.protocol === protocol && h.networkType === networkProfile,
        );
        const now = Date.now();
        let next: ServerHistoryEntry[];
        if (existingIdx >= 0) {
          const item = prev[existingIdx];
          const rapidDrops = !success && durationSec > 0 && durationSec < 60 ? item.rapidDrops + 1 : success ? 0 : item.rapidDrops;
          const quarantinedUntil = rapidDrops >= 2 ? now + Math.min(30, 5 * rapidDrops) * 60_000 : null;
          next = [...prev];
          next[existingIdx] = {
            ...item,
            successes: item.successes + (success ? 1 : 0),
            failures: item.failures + (success ? 0 : 1),
            rapidDrops,
            quarantinedUntil,
            lastOutcomeAt: now,
            lastDurationSec: durationSec,
          };
        } else {
          next = [
            {
              serverKey: key,
              hostname: server.hostName,
              protocol,
              networkType: networkProfile,
              successes: success ? 1 : 0,
              failures: success ? 0 : 1,
              rapidDrops: 0,
              quarantinedUntil: null,
              lastOutcomeAt: now,
              lastDurationSec: durationSec,
            },
            ...prev.slice(0, 149),
          ];
        }
        writeJson(STORAGE_KEYS.history, next);
        return next;
      });
    },
    [networkProfile],
  );

  const clearHistory = useCallback(() => {
    setHistory([]);
    writeJson(STORAGE_KEYS.history, []);
    showToast('Connection history cleared.');
  }, [showToast]);

  const clearTimers = useCallback(() => {
    if (connectTimerRef.current) {
      window.clearTimeout(connectTimerRef.current);
      connectTimerRef.current = null;
    }
    if (trafficTimerRef.current) {
      window.clearInterval(trafficTimerRef.current);
      trafficTimerRef.current = null;
    }
  }, []);

  // Simulated live traffic ticker while connected (persisted daily & total totals)
  useEffect(() => {
    if (runState.kind !== 'connected') {
      if (trafficTimerRef.current) {
        window.clearInterval(trafficTimerRef.current);
        trafficTimerRef.current = null;
      }
      setTraffic((prev) => ({
        ...prev,
        downloadSpeedBps: 0,
        uploadSpeedBps: 0,
      }));
      return;
    }

    const baseCapacity = Math.min(85_000_000, Math.max(4_000_000, runState.server.speed * 0.12));
    trafficTimerRef.current = window.setInterval(() => {
      const dlBps = baseCapacity * (0.18 + Math.random() * 0.45);
      const ulBps = baseCapacity * (0.04 + Math.random() * 0.12);
      const dlBytes = Math.round(dlBps / 8);
      const ulBytes = Math.round(ulBps / 8);
      setTraffic((prev) => {
        const next: TrafficStats = {
          downloadSpeedBps: dlBps,
          uploadSpeedBps: ulBps,
          sessionDownloadBytes: prev.sessionDownloadBytes + dlBytes,
          sessionUploadBytes: prev.sessionUploadBytes + ulBytes,
          todayKey: todayKey(),
          todayDownloadBytes: prev.todayDownloadBytes + dlBytes,
          todayUploadBytes: prev.todayUploadBytes + ulBytes,
          totalDownloadBytes: prev.totalDownloadBytes + dlBytes,
          totalUploadBytes: prev.totalUploadBytes + ulBytes,
        };
        writeJson(STORAGE_KEYS.traffic, next);
        return next;
      });
    }, 1000);

    return () => {
      if (trafficTimerRef.current) {
        window.clearInterval(trafficTimerRef.current);
        trafficTimerRef.current = null;
      }
    };
  }, [runState]);

  const stopConnection = useCallback(() => {
    clearTimers();
    setRunState((prev) => {
      if (prev.kind === 'connected') {
        const dur = Math.round((Date.now() - prev.connectedAt) / 1000);
        if (prev.protocol) {
          recordOutcome(prev.server, prev.protocol, dur >= 2, dur);
        }
        appendLog(`[TUNNEL] Disconnected from ${prev.server.hostName} after ${dur}s`);
      } else if (prev.kind === 'connecting') {
        appendLog(`[AUTOMODE] Cancelled attempt to ${prev.server.hostName}`);
      }
      return { kind: 'disconnected' };
    });
  }, [appendLog, clearTimers, recordOutcome]);

  const connectCandidate = useCallback(
    (
      server: VpnServer,
      protocol: ManualProtocol,
      origin: ConnectionOrigin,
      attempt: number,
      total: number,
    ) => {
      clearTimers();
      setRunState({
        kind: 'connecting',
        server,
        protocol: protocol === 'L2TP_IPSEC' ? null : protocol,
        attempt,
        total,
        origin,
      });
      setTraffic((prev) => ({
        ...prev,
        sessionDownloadBytes: 0,
        sessionUploadBytes: 0,
      }));
      appendLog(
        `[AUTOMODE] Attempt ${attempt}/${total}: dialing ${server.hostName} (${server.ip}) via ${protocol} [${networkProfile}]`,
      );
      if (protocol === 'SOFTETHER_UDP' || protocol === 'SOFTETHER_TCP') {
        appendLog(`[SOFTETHER_CONNECTIONS] Target=${settings.softetherMaxConnections} active=1`);
      }

      const delayMs = origin === 'MANUAL' ? 1100 : Math.min(2200, Math.max(900, settings.autoAttemptTimeoutSec * 120));
      connectTimerRef.current = window.setTimeout(() => {
        const assignedIp = randomAssignedIp();
        setRunState({
          kind: 'connected',
          server,
          protocol,
          origin,
          assignedIp,
          connectedAt: Date.now(),
        });
        setLastConnection(server);
        setLastProtocol(protocol);
        writeJson(STORAGE_KEYS.lastConnection, server);
        recordOutcome(server, protocol, true, 0);
        appendLog(`[TUNNEL] Connected to ${server.hostName} (${assignedIp}) via ${protocol}`);
        showToast(`Connected to ${server.countryLong} (${protocol.replace(/_/g, ' ')})`, 'success');
      }, delayMs);
    },
    [appendLog, clearTimers, networkProfile, recordOutcome, settings.autoAttemptTimeoutSec, settings.softetherMaxConnections, showToast],
  );

  const getRankedCandidates = useCallback(() => {
    const order =
      networkProfile === 'WIFI' ? settings.autoProtocolOrderWifi : settings.autoProtocolOrderMobile;
    if (order.length === 0) return { candidates: [] as { server: VpnServer; protocol: AutoModeProtocol }[], error: 'NO_ENABLED_PROTOCOL' as const };

    const now = Date.now();
    const quarantined = new Set(
      history
        .filter((h) => h.quarantinedUntil && h.quarantinedUntil > now)
        .map((h) => h.serverKey),
    );

    const eligible: { server: VpnServer; protocol: AutoModeProtocol; rank: number }[] = [];
    for (const s of allVisibleServers) {
      if (
        settings.autoModeCountry !== COUNTRY_RANDOM &&
        s.countryShort.toUpperCase() !== settings.autoModeCountry.toUpperCase()
      ) {
        continue;
      }
      if (quarantined.has(serverIdentity(s))) continue;
      const proto = firstUsableProtocol(s, order);
      if (!proto) continue;

      const histBoost = history
        .filter((h) => h.serverKey === serverIdentity(s) && h.networkType === networkProfile)
        .reduce((acc, h) => acc + h.successes * 6 - h.failures * 4, 0);
      const favBoost = favourites.has(s.hostName) ? 12 : 0;
      eligible.push({
        server: s,
        protocol: proto,
        rank: (s.qualityScore ?? 50) + histBoost + favBoost,
      });
    }

    eligible.sort((a, b) => b.rank - a.rank || b.server.speed - a.server.speed);
    if (eligible.length === 0) {
      return { candidates: [], error: 'NO_SERVER' as const };
    }
    return {
      candidates: eligible.map(({ server, protocol }) => ({ server, protocol })),
      error: null,
    };
  }, [allVisibleServers, favourites, history, networkProfile, settings.autoModeCountry, settings.autoProtocolOrderMobile, settings.autoProtocolOrderWifi]);

  const startAutoMode = useCallback(() => {
    if (allVisibleServers.length === 0) {
      setRunState({
        kind: 'error',
        code: 'EMPTY_LIST',
        message: 'Update the server list before starting Auto Mode.',
      });
      showToast('Update the server list first.', 'error');
      setRoute('home');
      return;
    }
    const { candidates, error } = getRankedCandidates();
    if (error) {
      setRunState({
        kind: 'error',
        code: error,
        message:
          error === 'NO_ENABLED_PROTOCOL'
            ? 'No Auto Mode protocols are enabled. Enable at least one in Settings.'
            : 'No eligible server matches your country filter and enabled protocols.',
      });
      appendLog(`[AUTOMODE] Start aborted: ${error}`);
      return;
    }
    triedKeysRef.current = new Set([serverIdentity(candidates[0].server)]);
    connectCandidate(candidates[0].server, candidates[0].protocol, 'AUTO_CONNECT', 1, candidates.length);
  }, [allVisibleServers.length, appendLog, connectCandidate, getRankedCandidates, showToast]);

  const tryNextServer = useCallback(() => {
    const { candidates, error } = getRankedCandidates();
    if (error) {
      setRunState({
        kind: 'error',
        code: error,
        message:
          error === 'NO_ENABLED_PROTOCOL'
            ? 'No Auto Mode protocols are enabled.'
            : 'No eligible servers available.',
      });
      return;
    }
    const next = candidates.find((c) => !triedKeysRef.current.has(serverIdentity(c.server)));
    if (!next) {
      setRunState({
        kind: 'error',
        code: 'NO_MORE_UNTRIED',
        message: 'Every eligible server has been tried in this session.',
      });
      appendLog('[AUTOMODE] Exhausted all untried candidates in session');
      triedKeysRef.current = new Set();
      return;
    }
    triedKeysRef.current.add(serverIdentity(next.server));
    connectCandidate(
      next.server,
      next.protocol,
      'AUTO_CONNECT',
      triedKeysRef.current.size,
      candidates.length,
    );
  }, [appendLog, connectCandidate, getRankedCandidates]);

  const connectManual = useCallback(
    (server: VpnServer, protocol: ManualProtocol) => {
      if (protocol === 'L2TP_IPSEC') {
        setL2tpServer(server);
        return;
      }
      connectCandidate(server, protocol, 'MANUAL', 1, 1);
    },
    [connectCandidate],
  );

  const downloadOvpnProfile = useCallback(
    (server: VpnServer, preferredProto?: 'tcp' | 'udp'): boolean => {
      if (!hasOpenVpnProfile(server)) {
        showToast('No embedded OpenVPN profile is available for this server.', 'error');
        return false;
      }
      try {
        let ovpnText = atob(server.openVpnConfigDataBase64.replace(/\s+/g, ''));
        if (preferredProto === 'udp' && server.openVpnUdpPort > 0) {
          ovpnText = ovpnText
            .replace(/^\s*proto\s+\w+/im, 'proto udp')
            .replace(/^\s*remote\s+(\S+)\s+\d+/im, `remote $1 ${server.openVpnUdpPort}`);
        } else if (preferredProto === 'tcp' && server.openVpnTcpPort > 0) {
          ovpnText = ovpnText
            .replace(/^\s*proto\s+\w+/im, 'proto tcp')
            .replace(/^\s*remote\s+(\S+)\s+\d+/im, `remote $1 ${server.openVpnTcpPort}`);
        }
        const safeName = (server.hostName || server.ip).replace(/[^a-zA-Z0-9._-]/g, '_');
        const suffix = preferredProto ? `-${preferredProto}` : '';
        downloadTextFile(`${safeName}${suffix}.ovpn`, ovpnText, 'application/x-openvpn-profile');
        showToast(`Saved ${safeName}${suffix}.ovpn`, 'success');
        appendLog(`[OPENVPN] Exported profile ${safeName}${suffix}.ovpn`);
        return true;
      } catch {
        showToast('Failed to decode embedded OpenVPN profile.', 'error');
        return false;
      }
    },
    [appendLog, showToast],
  );

  const clearStatistics = useCallback(() => {
    const reset = initialTraffic();
    setTraffic(reset);
    writeJson(STORAGE_KEYS.traffic, reset);
    showToast('Traffic statistics cleared.');
  }, [showToast]);

  const navigate = useCallback(
    (next: NavRoute) => {
      if (next === 'status' && !lastConnection && runState.kind !== 'connected') {
        showToast('Connect to a server first to view connection status.', 'default');
        return;
      }
      setSelectedServer(null);
      setL2tpServer(null);
      setRoute(next);
    },
    [lastConnection, runState.kind, showToast],
  );

  const openServerDetail = useCallback((server: VpnServer) => setSelectedServer(server), []);
  const closeServerDetail = useCallback(() => setSelectedServer(null), []);
  const openL2tpGuide = useCallback((server: VpnServer) => setL2tpServer(server), []);
  const closeL2tpGuide = useCallback(() => setL2tpServer(null), []);
  const dismissUpdateBanner = useCallback(() => setUpdateBanner(null), []);

  const value: VpnAppContextValue = {
    route,
    navigate,
    selectedServer,
    openServerDetail,
    closeServerDetail,
    l2tpServer,
    openL2tpGuide,
    closeL2tpGuide,
    servers: collectedServers,
    allVisibleServers,
    manualServers,
    favourites,
    lastUpdatedAt,
    isLoadingServers,
    serverLoadError,
    discoveryStage,
    refreshServers,
    toggleFavourite,
    deleteServer,
    purgeCollectedServers,
    exportServerCsv,
    downloadServerCsv,
    importCsvText,
    removeManualServer,
    settings,
    updateSettings,
    networkProfile,
    setNetworkProfile,
    emergencySources,
    addEmergencySource,
    toggleEmergencySource,
    removeEmergencySource,
    excludedApps,
    toggleExcludedApp,
    addCustomExcludedApp,
    clearTransientCache,
    runState,
    lastConnection,
    lastProtocol,
    traffic,
    clearStatistics,
    history,
    clearHistory,
    logs,
    appendLog,
    clearLogs,
    startAutoMode,
    stopConnection,
    tryNextServer,
    connectManual,
    downloadOvpnProfile,
    checkForUpdates,
    updateBanner,
    dismissUpdateBanner,
    toast,
    showToast,
    dismissToast,
  };

  return <VpnAppContext.Provider value={value}>{children}</VpnAppContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export function useVpnApp() {
  const ctx = useContext(VpnAppContext);
  if (!ctx) throw new Error('useVpnApp must be used inside VpnAppProvider');
  return ctx;
}
