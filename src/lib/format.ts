// Formatting helpers ported from VPNGateConnection.kt, TrafficStats.kt, DateTimeFormatterUtil.kt, ServerCard.kt

export function formatSpeedMbps(speedBps: number): string {
  if (!speedBps || speedBps <= 0) return '0.00';
  return (speedBps / 1_000_000).toFixed(2);
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let idx = 0;
  let value = bytes;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx++;
  }
  return `${value >= 100 || idx === 0 ? value.toFixed(0) : value.toFixed(2)} ${units[idx]}`;
}

export function formatBitrate(bps: number): string {
  if (!bps || bps <= 0) return '0 bps';
  if (bps >= 1_000_000_000) return `${(bps / 1_000_000_000).toFixed(2)} Gbps`;
  if (bps >= 1_000_000) return `${(bps / 1_000_000).toFixed(2)} Mbps`;
  if (bps >= 1_000) return `${(bps / 1_000).toFixed(1)} Kbps`;
  return `${Math.round(bps)} bps`;
}

export function formatUptimeShort(uptimeMs: number): string {
  if (!uptimeMs || uptimeMs <= 0) return '—';
  const seconds = Math.floor(uptimeMs / 1000);
  if (seconds < 60) return `${uptimeMs}ms`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  return `${Math.floor(seconds / 86400)}d`;
}

export function formatUptimeLong(uptimeMs: number): string {
  if (!uptimeMs || uptimeMs <= 0) return 'Unknown';
  const totalSec = Math.floor(uptimeMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-US').format(Math.round(n));
}

export function formatLastUpdated(ts: number): string {
  if (!ts || ts <= 0) return 'Never updated';
  const d = new Date(ts);
  return `Last updated: ${d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

export function countryCodeToEmoji(code: string | null | undefined): string {
  if (!code || code.length !== 2) return '🌐';
  const upper = code.toUpperCase();
  const a = upper.charCodeAt(0);
  const b = upper.charCodeAt(1);
  if (a < 65 || a > 90 || b < 65 || b > 90) return '🌐';
  return String.fromCodePoint(0x1f1e6 + (a - 65), 0x1f1e6 + (b - 65));
}

export function isValidCidr(token: string): boolean {
  const trimmed = token.trim();
  if (!trimmed) return false;
  const parts = trimmed.split('/');
  if (parts.length !== 2) return false;
  const [ip, prefixStr] = parts;
  if (!/^\d+$/.test(prefixStr)) return false;
  const prefix = Number.parseInt(prefixStr, 10);

  if (ip.includes(':')) {
    return prefix >= 0 && prefix <= 128 && /^[0-9a-fA-F:]+$/.test(ip);
  }
  const octets = ip.split('.');
  if (octets.length !== 4) return false;
  const validOctets = octets.every((o) => /^\d{1,3}$/.test(o) && Number(o) >= 0 && Number(o) <= 255);
  return validOctets && prefix >= 0 && prefix <= 32;
}

export function validateCidrList(raw: string): { valid: string[]; invalid: string[] } {
  const tokens = raw
    .split(/[,;\r\n]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const valid: string[] = [];
  const invalid: string[] = [];
  const seen = new Set<string>();
  for (const t of tokens) {
    if (isValidCidr(t)) {
      if (!seen.has(t)) {
        seen.add(t);
        valid.push(t);
      }
    } else {
      invalid.push(t);
    }
  }
  return { valid: valid.slice(0, 256), invalid };
}

export function downloadTextFile(filename: string, content: string, mime = 'text/csv;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
