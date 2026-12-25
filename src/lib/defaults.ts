import type { AppSettings, DnsPreset, AutoModeProtocol } from '../types/vpn';

export const DNS_PRESETS: DnsPreset[] = [
  {
    id: 'GOOGLE',
    label: 'Google DNS',
    primary: '8.8.8.8',
    secondary: '8.8.4.4',
    description: '8.8.8.8 / 8.8.4.4',
  },
  {
    id: 'CLOUDFLARE',
    label: 'Cloudflare DNS',
    primary: '1.1.1.1',
    secondary: '1.0.0.1',
    description: '1.1.1.1 / 1.0.0.1',
  },
  {
    id: 'SHECAN',
    label: 'Shecan',
    primary: '178.22.122.100',
    secondary: '185.51.200.2',
    description: '178.22.122.100 / 185.51.200.2',
  },
  {
    id: 'QUAD9',
    label: 'Quad9 (Default)',
    primary: '9.9.9.9',
    secondary: '149.112.112.112',
    description: '9.9.9.9 / 149.112.112.112',
  },
];

export const DEFAULT_DNS_PRESET = DNS_PRESETS[3]; // Quad9

export function getDnsPresetId(primary: string, secondary: string): DnsPreset['id'] | 'CUSTOM' {
  const match = DNS_PRESETS.find((p) => p.primary === primary.trim() && p.secondary === secondary.trim());
  return match ? match.id : 'CUSTOM';
}

export const AUTO_PROTOCOL_META: Record<
  AutoModeProtocol,
  { label: string; short: string; transport: string }
> = {
  SOFTETHER_UDP: { label: 'SoftEther UDP', short: 'SE UDP', transport: 'UDP' },
  OPENVPN_UDP: { label: 'OpenVPN UDP', short: 'OVPN UDP', transport: 'UDP' },
  MS_SSTP: { label: 'Microsoft SSTP', short: 'SSTP', transport: 'TLS/TCP' },
  SOFTETHER_TCP: { label: 'SoftEther TCP', short: 'SE TCP', transport: 'TCP' },
  OPENVPN_TCP: { label: 'OpenVPN TCP', short: 'OVPN TCP', transport: 'TCP' },
};

export const ALL_AUTOMATABLE_PROTOCOLS: AutoModeProtocol[] = [
  'SOFTETHER_UDP',
  'OPENVPN_UDP',
  'MS_SSTP',
  'SOFTETHER_TCP',
  'OPENVPN_TCP',
];

export const DEFAULT_ENABLED_PROTOCOLS: AutoModeProtocol[] = [
  'SOFTETHER_UDP',
  'OPENVPN_UDP',
  'MS_SSTP',
];

export const DEFAULT_EXCLUDED_APPS = [
  { pkg: 'app.rbmain.a', name: 'Rubika', note: 'Iranian social/messaging platform' },
  { pkg: 'cab.snapp.passenger', name: 'Snapp', note: 'Iranian ride-hailing' },
  { pkg: 'com.byagowi.persiancalendar', name: 'Persian Calendar', note: 'Persian (Jalali) calendar' },
  { pkg: 'com.farsitel.bazaar', name: 'Cafe Bazaar', note: 'Iranian Android app store' },
  { pkg: 'com.myirancell', name: 'My Irancell', note: 'MTN Irancell mobile operator' },
  { pkg: 'com.pmb.mobile', name: 'Bank Mellat', note: 'Iranian bank' },
  { pkg: 'com.rahand.qbank', name: 'QBank', note: 'Iranian exam question bank' },
  { pkg: 'ir.bmi.bam.nativeweb', name: 'Baam', note: 'Iranian ride-hailing' },
  { pkg: 'ir.easytrader.orbis.m.twa', name: 'EasyTrader Arbis', note: 'Iranian brokerage' },
  { pkg: 'ir.eitaa.messenger', name: 'Eitaa', note: 'Iranian messenger' },
  { pkg: 'ir.nasim', name: 'Bale', note: 'Iranian messenger' },
  { pkg: 'org.rajman.neshan.traffic.tehran.navigator', name: 'Neshan', note: 'Iranian map/navigation' },
];

export const DEFAULT_SETTINGS: AppSettings = {
  notifySpeed: false,
  notifyDisconnectErrors: false,
  notifyAutoModeProgress: false,
  useDomainToConnect: false,
  useCustomDns: false,
  dns1: DEFAULT_DNS_PRESET.primary,
  dns2: DEFAULT_DNS_PRESET.secondary,
  splitRoutingEnabled: false,
  useIranIpSource: true,
  splitRoutingBypassCidrs: '',
  iranIpSnapshotCount: null,
  iranIpSnapshotUpdatedAt: null,
  autoProtocolOrderWifi: [...DEFAULT_ENABLED_PROTOCOLS],
  autoProtocolOrderMobile: [...DEFAULT_ENABLED_PROTOCOLS],
  autoAttemptTimeoutSec: 12,
  autoMaxAttemptsPerServer: 2,
  autoReconnect: true,
  autoModeCountry: 'RANDOM',
  softetherMaxConnections: 8,
  serverListCap: 1000,
  serverUpdateIntervalHours: 24,
  serverUpdateTimeoutSec: 45,
  excludeRussia: true,
  downloadVpnGateCsv: true,
  recordWifiSsid: false,
  startupScreen: 0,
  language: 'en',
  theme: 2, // Default Dark matching Theme.kt
  developerMode: false,
};

export const SERVER_UPDATE_INTERVAL_OPTIONS = [
  { hours: 1, label: 'Every 1 hour' },
  { hours: 3, label: 'Every 3 hours' },
  { hours: 6, label: 'Every 6 hours' },
  { hours: 12, label: 'Every 12 hours' },
  { hours: 24, label: 'Daily (24 hours)' },
  { hours: 72, label: 'Every 3 days' },
  { hours: 168, label: 'Weekly (7 days)' },
];
