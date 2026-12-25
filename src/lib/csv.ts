import type { VpnServer } from '../types/vpn';

/**
 * Port of VpnM's ManualCsvImport + EmergencyCsvParser + VpnGateApiParser + ServerActions.toCsv.
 * Supports:
 *  - Extended 29-column VpnM CSV (`schema_version=1.0`)
 *  - Standard 15-column VPN Gate API CSV (`*vpn_servers` + `#HostName,IP,...`)
 * Enforces hard limits: 1 MiB UTF-8 max, 2,000 data rows max.
 */

export const CSV_MAX_BYTES = 1_048_576;
export const CSV_MAX_ROWS = 2000;

export const EXTENDED_CSV_HEADER = [
  'HostName',
  'IP',
  'Score',
  'Ping',
  'Speed',
  'CountryLong',
  'CountryShort',
  'NumVpnSessions',
  'Uptime',
  'TotalUsers',
  'TotalTraffic',
  'LogType',
  'Operator',
  'Message',
  'OpenVPN_ConfigData_Base64',
  'schema_version',
  'SE_TCP_Port',
  'SE_UDP_Supported',
  'SE_UDP_Port',
  'OpenVPN_TCP_Port',
  'OpenVPN_UDP_Port',
  'L2TP_Supported',
  'SSTP_Supported',
  'SSTP_Hostname',
  'SSTP_Port',
  'Has_IPv6',
  'FirstSeenAt',
  'LastSeenAt',
  'SourceTag',
];

export type CsvImportFormat = 'APP_CSV' | 'VPN_GATE_API' | 'UNKNOWN';

export type CsvImportResult =
  | {
      ok: true;
      format: CsvImportFormat;
      servers: VpnServer[];
      rejectedCount: number;
      rejectedReasons: string[];
    }
  | {
      ok: false;
      reason: 'EMPTY' | 'TOO_LARGE' | 'TOO_MANY_ROWS' | 'UNRECOGNIZED' | 'NO_VALID_ROWS' | 'PARSE_ERROR';
      detail: string;
    };

/** RFC-4180 CSV parser supporting quoted multiline fields and escaped quotes. */
export function parseRfc4180Csv(input: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      if (row.some((c) => c.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = '';
    } else if (ch === '\r') {
      if (input[i + 1] === '\n') i++;
      row.push(field);
      if (row.some((c) => c.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((c) => c.length > 0)) {
      rows.push(row);
    }
  }

  return rows;
}

function normalizeCsv(raw: string): string {
  let text = raw;
  if (text.startsWith('\uFEFF')) text = text.slice(1);
  return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
}

function findHeaderRowIndex(rows: string[][]): number {
  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const first = (rows[i][0] ?? '').trim().replace(/^#/, '');
    if (first === 'HostName' && rows[i].length >= 7) {
      return i;
    }
  }
  return -1;
}

function toInt(val: string | undefined, fallback = 0): number {
  if (!val) return fallback;
  const n = Number.parseInt(val.trim(), 10);
  return Number.isFinite(n) ? n : fallback;
}

function toNum(val: string | undefined, fallback = 0): number {
  if (!val) return fallback;
  const n = Number(val.trim());
  return Number.isFinite(n) ? n : fallback;
}

function toBool(val: string | undefined): boolean {
  if (!val) return false;
  const v = val.trim().toLowerCase();
  return v === 'true' || v === '1' || v === 'yes';
}

function isValidIpv4(ip: string): boolean {
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return false;
  return parts.every((p) => {
    if (!/^\d{1,3}$/.test(p)) return false;
    const n = Number(p);
    return n >= 0 && n <= 255;
  });
}

function extractOpenVpnInfoFromBase64(b64: string): { proto: 'tcp' | 'udp' | null; port: number } {
  if (!b64 || b64.length < 16) return { proto: null, port: 0 };
  try {
    const decoded = atob(b64.replace(/\s+/g, ''));
    const protoMatch = decoded.match(/^\s*proto\s+(tcp|udp)/im);
    const remoteMatch = decoded.match(/^\s*remote\s+\S+\s+(\d+)/im);
    return {
      proto: protoMatch ? (protoMatch[1].toLowerCase() as 'tcp' | 'udp') : null,
      port: remoteMatch ? Number.parseInt(remoteMatch[1], 10) : 0,
    };
  } catch {
    return { proto: null, port: 0 };
  }
}

export function parseCsvServers(raw: string, opts?: { sourceTag?: string; isManual?: boolean; ignoreByteCap?: boolean }): CsvImportResult {
  if (!raw || raw.trim().length === 0) {
    return { ok: false, reason: 'EMPTY', detail: 'CSV input is empty.' };
  }

  const byteLen = new TextEncoder().encode(raw).length;
  if (!opts?.ignoreByteCap && byteLen > CSV_MAX_BYTES) {
    return {
      ok: false,
      reason: 'TOO_LARGE',
      detail: `Input exceeds the 1 MiB limit (${(byteLen / 1024).toFixed(1)} KiB).`,
    };
  }

  const text = normalizeCsv(raw);
  const rows = parseRfc4180Csv(text);
  const headerIdx = findHeaderRowIndex(rows);
  if (headerIdx < 0) {
    return {
      ok: false,
      reason: 'UNRECOGNIZED',
      detail: 'Missing HostName header row. Expected VpnM extended CSV or VPN Gate API CSV.',
    };
  }

  const header = rows[headerIdx].map((col, idx) =>
    (idx === 0 ? col.replace(/^#/, '') : col).trim(),
  );

  const format: CsvImportFormat = header.includes('schema_version')
    ? 'APP_CSV'
    : header.includes('HostName') && header.includes('IP') && header.includes('OpenVPN_ConfigData_Base64')
      ? 'VPN_GATE_API'
      : 'UNKNOWN';

  if (format === 'UNKNOWN') {
    return {
      ok: false,
      reason: 'UNRECOGNIZED',
      detail: 'Unrecognized CSV schema.',
    };
  }

  const dataRows = rows.slice(headerIdx + 1).filter((r) => {
    const first = (r[0] ?? '').trim();
    return first.length > 0 && !first.startsWith('*') && !first.startsWith('#');
  });

  if (dataRows.length > CSV_MAX_ROWS) {
    return {
      ok: false,
      reason: 'TOO_MANY_ROWS',
      detail: `Input has ${dataRows.length} rows, exceeding the maximum of ${CSV_MAX_ROWS}.`,
    };
  }

  const colIndex = new Map<string, number>();
  header.forEach((h, i) => colIndex.set(h, i));
  const get = (row: string[], name: string) => {
    const idx = colIndex.get(name);
    return idx !== undefined ? (row[idx] ?? '') : '';
  };

  const now = Date.now();
  const servers: VpnServer[] = [];
  const reasonsMap = new Map<string, number>();
  let rejectedCount = 0;

  const reject = (reason: string) => {
    rejectedCount++;
    reasonsMap.set(reason, (reasonsMap.get(reason) ?? 0) + 1);
  };

  for (const r of dataRows) {
    const hostName = get(r, 'HostName').trim();
    const ip = get(r, 'IP').trim();
    if (!hostName && !ip) {
      reject('Missing HostName and IP');
      continue;
    }
    if (ip && !isValidIpv4(ip) && !ip.includes(':')) {
      reject('Invalid IP address');
      continue;
    }

    const openVpnConfigDataBase64 = get(r, 'OpenVPN_ConfigData_Base64').trim();
    const ovpnInfo = extractOpenVpnInfoFromBase64(openVpnConfigDataBase64);

    let seTcpPort = toInt(get(r, 'SE_TCP_Port'), 0);
    let seUdpSupported = toBool(get(r, 'SE_UDP_Supported'));
    let seUdpPort = toInt(get(r, 'SE_UDP_Port'), 0);
    let openVpnTcpPort = toInt(get(r, 'OpenVPN_TCP_Port'), 0);
    let openVpnUdpPort = toInt(get(r, 'OpenVPN_UDP_Port'), 0);

    if (format === 'VPN_GATE_API') {
      if (ovpnInfo.proto === 'tcp' && ovpnInfo.port > 0) {
        openVpnTcpPort = ovpnInfo.port;
        seTcpPort = ovpnInfo.port;
      } else if (ovpnInfo.proto === 'udp' && ovpnInfo.port > 0) {
        openVpnUdpPort = ovpnInfo.port;
        seUdpSupported = true;
        seUdpPort = ovpnInfo.port;
      }
    }

    const server: VpnServer = {
      hostName: hostName || ip,
      ip,
      score: toInt(get(r, 'Score'), 0),
      ping: get(r, 'Ping').trim() === '' ? -1 : toInt(get(r, 'Ping'), -1),
      speed: toNum(get(r, 'Speed'), 0),
      countryLong: get(r, 'CountryLong').trim() || 'Unknown',
      countryShort: get(r, 'CountryShort').trim().toUpperCase(),
      numVpnSessions: toInt(get(r, 'NumVpnSessions'), 0),
      uptime: toNum(get(r, 'Uptime'), 0),
      totalUsers: toNum(get(r, 'TotalUsers'), 0),
      totalTraffic: toNum(get(r, 'TotalTraffic'), 0),
      logType: get(r, 'LogType').trim() || '2weeks',
      operator: get(r, 'Operator'),
      message: get(r, 'Message'),
      openVpnConfigDataBase64,
      schemaVersion: get(r, 'schema_version').trim() || '1.0',
      seTcpPort,
      seUdpSupported,
      seUdpPort,
      openVpnTcpPort,
      openVpnUdpPort,
      l2tpSupported: toBool(get(r, 'L2TP_Supported')),
      sstpSupported: toBool(get(r, 'SSTP_Supported')),
      sstpHostname: get(r, 'SSTP_Hostname').trim(),
      sstpPort: toInt(get(r, 'SSTP_Port'), 0),
      hasIpv6: toBool(get(r, 'Has_IPv6')),
      firstSeenAt: toNum(get(r, 'FirstSeenAt'), now) || now,
      lastSeenAt: toNum(get(r, 'LastSeenAt'), now) || now,
      sourceTag: opts?.sourceTag ?? (get(r, 'SourceTag').trim() || 'csv'),
      isManual: opts?.isManual ?? false,
    };

    server.qualityScore = computeQualityScore(server);
    servers.push(server);
  }

  if (servers.length === 0) {
    return {
      ok: false,
      reason: 'NO_VALID_ROWS',
      detail: 'No valid server rows could be parsed from the CSV.',
    };
  }

  const rejectedReasons = Array.from(reasonsMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([label, count]) => `${label} x${count}`);

  return {
    ok: true,
    format,
    servers,
    rejectedCount,
    rejectedReasons,
  };
}

function escapeCsvField(val: string | number | boolean): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/** Exports one or more servers using VpnM's 29-column extended RFC-4180 CSV schema. */
export function exportServersToCsv(servers: VpnServer[]): string {
  const lines: string[] = [EXTENDED_CSV_HEADER.join(',')];
  for (const s of servers) {
    const row = [
      s.hostName,
      s.ip,
      s.score,
      s.ping >= 0 ? s.ping : '',
      s.speed,
      s.countryLong,
      s.countryShort,
      s.numVpnSessions,
      s.uptime,
      s.totalUsers,
      s.totalTraffic,
      s.logType,
      s.operator,
      s.message,
      s.openVpnConfigDataBase64,
      s.schemaVersion || '1.0',
      s.seTcpPort,
      s.seUdpSupported,
      s.seUdpPort,
      s.openVpnTcpPort,
      s.openVpnUdpPort,
      s.l2tpSupported,
      s.sstpSupported,
      s.sstpHostname,
      s.sstpPort,
      s.hasIpv6,
      s.firstSeenAt,
      s.lastSeenAt,
      s.sourceTag,
    ];
    lines.push(row.map(escapeCsvField).join(','));
  }
  return lines.join('\n');
}

/** Port of VpnM's ServerQualityCalculator.kt (speed 0..30, ping 0..25, sessions 0..15, uptime 0..15, sources 0..15). */
export function computeQualityScore(server: VpnServer): number {
  const speedMbps = server.speed / 1_000_000;
  const ping = server.ping;
  const sessions = server.numVpnSessions;
  const uptimeDays = server.uptime / 86_400_000;

  let score = 0;

  // Speed: 0..30
  if (speedMbps >= 1000) score += 30;
  else if (speedMbps >= 500) score += 27;
  else if (speedMbps >= 250) score += 24;
  else if (speedMbps >= 100) score += 20;
  else if (speedMbps >= 50) score += 15;
  else if (speedMbps >= 10) score += 9;
  else if (speedMbps > 0) score += 4;

  // Ping: 0..25
  if (ping >= 1 && ping <= 20) score += 25;
  else if (ping > 20 && ping <= 40) score += 22;
  else if (ping > 40 && ping <= 70) score += 19;
  else if (ping > 70 && ping <= 100) score += 15;
  else if (ping > 100 && ping <= 150) score += 10;
  else if (ping > 150 && ping <= 250) score += 5;

  // Sessions: 0..15
  if (sessions <= 5) score += 15;
  else if (sessions <= 20) score += 13;
  else if (sessions <= 50) score += 10;
  else if (sessions <= 100) score += 7;
  else if (sessions <= 200) score += 4;

  // Uptime: 0..15
  if (uptimeDays >= 90) score += 15;
  else if (uptimeDays >= 30) score += 12;
  else if (uptimeDays >= 7) score += 9;
  else if (uptimeDays >= 1) score += 5;

  // Source confidence: 0..15
  const src = (server.sourceTag || '').toLowerCase();
  if (src === 'merged') score += 9;
  else if (src) score += 5;

  // Protocol diversity bonus matching ServerQualityCalculator.scoreServer
  if (hasSoftEther(server)) score += 5;
  if (hasOpenVpn(server)) score += 4;
  if (server.sstpSupported) score += 3;
  if (server.l2tpSupported) score += 3;

  return Math.min(100, Math.round(score));
}

export function hasSoftEther(s: VpnServer): boolean {
  return s.seTcpPort > 0 || s.seUdpPort > 0 || s.seUdpSupported;
}

export function hasOpenVpn(s: VpnServer): boolean {
  return s.openVpnTcpPort > 0 || s.openVpnUdpPort > 0;
}

export function hasOpenVpnProfile(s: VpnServer): boolean {
  return Boolean(s.openVpnConfigDataBase64 && s.openVpnConfigDataBase64.trim().length > 20);
}

export function calculateDisplayHostname(s: VpnServer): string {
  if (!s.hostName) return s.ip;
  return s.hostName.endsWith('.opengw.net') ? s.hostName : `${s.hostName}.opengw.net`;
}

export function serverIdentity(s: VpnServer): string {
  return `${s.ip}|${s.hostName}`;
}
