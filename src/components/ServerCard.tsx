import React from 'react';
import {
  Clock,
  Download,
  Gauge,
  MoreVertical,
  Network,
  Pin,
  Star,
  Users,
} from 'lucide-react';
import type { VpnServer } from '../types/vpn';
import {
  calculateDisplayHostname,
  hasOpenVpnProfile,
  hasSoftEther,
} from '../lib/csv';
import { formatNumber, formatSpeedMbps, formatUptimeShort } from '../lib/format';
import { FlagBadge, ProtocolLabel } from './Common';

export const ServerCard: React.FC<{
  server: VpnServer;
  favourite: boolean;
  pinned?: boolean;
  highlight?: 'connecting' | 'connected' | null;
  onSelect: () => void;
  onToggleFavourite: () => void;
  onMoreActions: () => void;
  onDownloadOvpn?: () => void;
}> = ({
  server,
  favourite,
  pinned = false,
  highlight = null,
  onSelect,
  onToggleFavourite,
  onMoreActions,
  onDownloadOvpn,
}) => {
  const displayHost = calculateDisplayHostname(server);
  const canOvpnDownload = hasOpenVpnProfile(server);
  const badges: string[] = [];
  if (server.openVpnTcpPort > 0) badges.push(`TCP ${server.openVpnTcpPort}`);
  if (server.openVpnUdpPort > 0) badges.push(`UDP ${server.openVpnUdpPort}`);
  if (hasSoftEther(server)) badges.push('SoftEther');
  if (server.sstpSupported) badges.push('SSTP');
  if (server.l2tpSupported) badges.push('L2TP');

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
      className={`group rounded-2xl border transition-all duration-150 cursor-pointer px-4 py-3.5 text-left ${
        highlight
          ? 'bg-[var(--primary-container)]/35 border-[var(--primary)] shadow-sm'
          : 'bg-[var(--surface)] border-[var(--outline-subtle)] hover:border-[var(--outline)]'
      }`}
    >
      <div className="flex items-start gap-3">
        <FlagBadge countryCode={server.countryShort} size="md" className="mt-0.5" />

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            <h3 className="font-display font-semibold text-[15px] text-[var(--on-surface)] truncate">
              {server.countryLong}
            </h3>
            {pinned && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--on-primary-container)] bg-[var(--primary-container)] px-1.5 py-0.5 rounded shrink-0">
                <Pin className="w-3 h-3" />
                Pinned
              </span>
            )}
            {highlight === 'connected' && (
              <span className="inline-flex items-center text-[11px] font-semibold text-white bg-[var(--auto-connected)] px-2 py-0.5 rounded shrink-0">
                Connected
              </span>
            )}
            {highlight === 'connecting' && (
              <span className="inline-flex items-center text-[11px] font-semibold text-slate-950 bg-[var(--auto-connecting)] px-2 py-0.5 rounded shrink-0">
                Connecting
              </span>
            )}
            {server.isManual && (
              <span className="text-[11px] font-medium text-[var(--secondary)] shrink-0">
                Manual
              </span>
            )}
          </div>
          <p className="text-xs text-[var(--on-surface-variant)] truncate mt-0.5">
            {displayHost}
          </p>
          <p className="text-xs font-mono tabular-nums text-[var(--on-surface-variant)] mt-0.5">
            {server.ip}
            <span className="mx-1.5 opacity-50">·</span>
            Score: {formatNumber(server.score)}
          </p>
        </div>

        <div
          className="flex items-center gap-0.5 shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          {canOvpnDownload && onDownloadOvpn && (
            <button
              type="button"
              onClick={onDownloadOvpn}
              title="Download OpenVPN profile (.ovpn)"
              aria-label="Download OpenVPN profile"
              className="p-2 rounded-lg text-[var(--primary)] hover:bg-[var(--surface-variant)] transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onToggleFavourite}
            title={favourite ? 'Remove from favourites' : 'Add to favourites'}
            aria-label={favourite ? 'Remove from favourites' : 'Add to favourites'}
            className={`p-2 rounded-lg hover:bg-[var(--surface-variant)] transition-colors cursor-pointer ${
              favourite ? 'text-[var(--primary)]' : 'text-[var(--on-surface-variant)]'
            }`}
          >
            <Star className="w-4 h-4" fill={favourite ? 'currentColor' : 'none'} />
          </button>
          <button
            type="button"
            onClick={onMoreActions}
            title="Server actions"
            aria-label="Server actions"
            className="p-2 rounded-lg text-[var(--on-surface-variant)] hover:bg-[var(--surface-variant)] transition-colors cursor-pointer"
          >
            <MoreVertical className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Metrics row matching ServerCard.kt */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-3 text-xs font-mono tabular-nums text-[var(--on-surface-variant)]">
        <span className="inline-flex items-center gap-1.5">
          <Gauge className="w-3.5 h-3.5 opacity-75" />
          {formatSpeedMbps(server.speed)} Mbps
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Network className="w-3.5 h-3.5 opacity-75" />
          {server.ping >= 0 ? `${server.ping} ms` : '—'}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5 opacity-75" />
          {formatNumber(server.numVpnSessions)}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 opacity-75" />
          {formatUptimeShort(server.uptime)}
        </span>
      </div>

      {/* Protocol badges */}
      {badges.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
          {badges.map((b) => (
            <ProtocolLabel key={b} label={b} />
          ))}
        </div>
      )}
    </div>
  );
};
