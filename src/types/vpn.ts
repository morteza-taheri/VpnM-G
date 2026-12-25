// Core domain models ported from VpnM Android (VPNGateConnection, AutoModeModels, Settings, History, Emergency Sources).

export type AutoModeProtocol =
  | 'SOFTETHER_UDP'
  | 'SOFTETHER_TCP'
  | 'OPENVPN_UDP'
  | 'OPENVPN_TCP'
  | 'MS_SSTP';

export type ManualProtocol = AutoModeProtocol | 'L2TP_IPSEC';

export type NetworkProfile = 'WIFI' | 'MOBILE_DATA';

export type ConnectionOrigin = 'AUTO_CONNECT' | 'AUTO_RECONNECT' | 'MANUAL';

export type NavRoute = 'auto' | 'home' | 'status' | 'settings' | 'about';

export type SortProperty = '' | 'country' | 'speed' | 'ping' | 'score' | 'uptime' | 'session';

export type SortOrder = 'ASC' | 'DESC';

export type NumberFilterOperator = 'EQ' | 'GT' | 'GTE' | 'LT' | 'LTE';

export interface ServerFilter {
  showTcp: boolean;
  showUdp: boolean;
  showL2tp: boolean;
  showSstp: boolean;
  showSoftether: boolean;
  favouriteOnly: boolean;
  ping: number | null;
  pingOperator: NumberFilterOperator;
  speed: number | null; // Mbps
  speedOperator: NumberFilterOperator;
  sessionCount: number | null;
  sessionOperator: NumberFilterOperator;
}

export const DEFAULT_SERVER_FILTER: ServerFilter = {
  showTcp: true,
  showUdp: true,
  showL2tp: true,
  showSstp: true,
  showSoftether: true,
  favouriteOnly: false,
  ping: null,
  pingOperator: 'LTE',
  speed: null,
  speedOperator: 'GTE',
  sessionCount: null,
  sessionOperator: 'GTE',
};

export interface VpnServer {
  hostName: string;
  ip: string;
  score: number;
  ping: number; // -1 or 0 means unknown
  speed: number; // bps
  countryLong: string;
  countryShort: string;
  numVpnSessions: number;
  uptime: number; // ms
  totalUsers: number;
  totalTraffic: number; // bytes
  logType: string;
  operator: string;
  message: string;
  openVpnConfigDataBase64: string;
  schemaVersion: string;
  seTcpPort: number;
  seUdpSupported: boolean;
  seUdpPort: number;
  openVpnTcpPort: number;
  openVpnUdpPort: number;
  l2tpSupported: boolean;
  sstpSupported: boolean;
  sstpHostname: string;
  sstpPort: number;
  hasIpv6: boolean;
  firstSeenAt: number;
  lastSeenAt: number;
  sourceTag: string;
  /** Derived or cached quality score 0..100 */
  qualityScore?: number;
  /** True if user added or imported manually (protected from pruning) */
  isManual?: boolean;
}

export interface EmergencySource {
  id: string;
  label: string;
  url: string;
  enabled: boolean;
  lastFetchedAt: number | null;
  lastStatus: string;
}

export interface DnsPreset {
  id: 'GOOGLE' | 'CLOUDFLARE' | 'SHECAN' | 'QUAD9';
  label: string;
  primary: string;
  secondary: string;
  description: string;
}

export interface AppSettings {
  // Notifications
  notifySpeed: boolean;
  notifyDisconnectErrors: boolean;
  notifyAutoModeProgress: boolean;
  // Connection & DNS
  useDomainToConnect: boolean;
  useCustomDns: boolean;
  dns1: string;
  dns2: string;
  // Split Routing (IP/CIDR)
  splitRoutingEnabled: boolean;
  useIranIpSource: boolean;
  splitRoutingBypassCidrs: string;
  iranIpSnapshotCount: number | null;
  iranIpSnapshotUpdatedAt: number | null;
  // Auto Mode
  autoProtocolOrderWifi: AutoModeProtocol[];
  autoProtocolOrderMobile: AutoModeProtocol[];
  autoAttemptTimeoutSec: number; // 5..30, default 12
  autoMaxAttemptsPerServer: number; // 1..10, default 2
  autoReconnect: boolean;
  autoModeCountry: string; // 'RANDOM' or ISO2 code
  softetherMaxConnections: number; // 1..32, default 8
  // Server list & retention
  serverListCap: number; // 10..2000, default 1000
  serverUpdateIntervalHours: number; // 1..168, default 24
  serverUpdateTimeoutSec: number; // 10..180, default 45
  excludeRussia: boolean;
  downloadVpnGateCsv: boolean;
  // Privacy & history
  recordWifiSsid: boolean;
  // Appearance & general
  startupScreen: 0 | 1 | 2; // 0 Auto Mode, 1 Home, 2 Status
  language: 'system' | 'en' | 'fa';
  theme: 0 | 1 | 2; // 0 System, 1 Light, 2 Dark (default Dark)
  developerMode: boolean;
}

export type AutoModeRunState =
  | { kind: 'disconnected' }
  | {
      kind: 'connecting';
      server: VpnServer;
      protocol: AutoModeProtocol | null;
      attempt: number;
      total: number;
      origin: ConnectionOrigin;
    }
  | {
      kind: 'connected';
      server: VpnServer;
      protocol: ManualProtocol | null;
      origin: ConnectionOrigin;
      assignedIp: string;
      connectedAt: number;
    }
  | {
      kind: 'error';
      code:
        | 'NO_SERVER'
        | 'NO_MORE_UNTRIED'
        | 'NO_ENABLED_PROTOCOL'
        | 'EMPTY_LIST'
        | 'GENERIC';
      message: string;
    };

export interface TrafficStats {
  downloadSpeedBps: number;
  uploadSpeedBps: number;
  sessionDownloadBytes: number;
  sessionUploadBytes: number;
  todayKey: string;
  todayDownloadBytes: number;
  todayUploadBytes: number;
  totalDownloadBytes: number;
  totalUploadBytes: number;
}

export interface ServerHistoryEntry {
  serverKey: string;
  hostname: string;
  protocol: ManualProtocol;
  networkType: NetworkProfile;
  successes: number;
  failures: number;
  rapidDrops: number;
  quarantinedUntil: number | null;
  lastOutcomeAt: number;
  lastDurationSec: number;
}

export interface UpdateManifest {
  schema_version: string;
  versionCode: number;
  versionName: string;
  releasePageUrl: string;
  notes: string;
}

export const CURRENT_APP_VERSION_NAME = '2.4.32';
export const CURRENT_APP_VERSION_CODE = 166;
export const COUNTRY_RANDOM = 'RANDOM';
export const DEFAULT_EMERGENCY_SOURCE_URL =
  'https://raw.githubusercontent.com/morteza-taheri/VpnM/main/Servers.csv';
