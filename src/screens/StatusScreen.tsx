import React from 'react';
import { ArrowDown, ArrowUp, ExternalLink, Trash2 } from 'lucide-react';
import { useVpnApp } from '../context/VpnAppContext';
import { formatBitrate, formatBytes } from '../lib/format';
import { FlagBadge } from '../components/Common';

export const StatusScreen: React.FC = () => {
  const {
    runState,
    lastConnection,
    lastProtocol,
    traffic,
    clearStatistics,
    history,
    clearHistory,
  } = useVpnApp();

  const isUp = runState.kind === 'connected';
  const isConnecting = runState.kind === 'connecting';
  const activeServer =
    runState.kind === 'connected' || runState.kind === 'connecting'
      ? runState.server
      : lastConnection;
  const protocolLabel =
    runState.kind === 'connected'
      ? runState.protocol
      : runState.kind === 'connecting'
        ? runState.protocol
        : lastProtocol;
  const assignedIp = runState.kind === 'connected' ? runState.assignedIp : '';

  const accentColor = isUp
    ? 'var(--auto-connected)'
    : isConnecting
      ? 'var(--auto-connecting)'
      : 'var(--outline)';

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-4 sm:py-6 space-y-4">
      <div className="pb-2">
        <h1 className="font-display text-lg font-bold tracking-tight text-[var(--on-surface)]">
          Status
        </h1>
        <p className="text-xs text-[var(--on-surface-variant)] mt-0.5">
          Connection report and traffic totals (simulated in browser preview)
        </p>
      </div>

      {/* Connection identity card matching StatusScreen.kt */}
      <div className="rounded-2xl bg-[var(--surface)] border border-[var(--outline-subtle)] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <span
            className="inline-flex items-center gap-2 text-xs font-semibold px-2.5 py-1 rounded-full"
            style={{
              color: isUp || isConnecting ? accentColor : 'var(--on-surface-variant)',
              backgroundColor:
                isUp || isConnecting
                  ? `color-mix(in srgb, ${accentColor} 16%, transparent)`
                  : 'var(--surface-variant)',
            }}
          >
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: accentColor }}
            />
            {isUp ? 'Connected' : isConnecting ? 'Connecting' : 'Disconnected'}
          </span>
          {protocolLabel && (
            <span className="text-xs font-semibold text-[var(--on-surface-variant)] bg-[var(--surface-variant)] px-2.5 py-1 rounded-lg">
              {protocolLabel.replace(/_/g, ' ')}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <FlagBadge countryCode={activeServer?.countryShort} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="font-display font-bold text-base text-[var(--on-surface)] truncate">
              {activeServer?.countryLong || '—'}
            </p>
            <p className="text-xs font-mono tabular-nums text-[var(--on-surface-variant)] truncate mt-0.5">
              {activeServer ? `${activeServer.hostName} · ${activeServer.ip}` : 'No server selected'}
            </p>
          </div>
        </div>

        {assignedIp && (
          <div className="flex items-center justify-between pt-3 border-t border-[var(--outline-subtle)] text-sm">
            <span className="text-[var(--on-surface-variant)]">Assigned VPN IP</span>
            <span className="font-mono tabular-nums font-medium">{assignedIp}</span>
          </div>
        )}

        {isUp && (
          <a
            href="https://www.whatismyip.com/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--link)] hover:underline"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Check public IP
          </a>
        )}
      </div>

      {/* Live rate */}
      <div className="rounded-2xl bg-[var(--surface)] border border-[var(--outline-subtle)] p-5">
        <h2 className="font-display text-sm font-semibold text-[var(--on-surface)] mb-3">
          Current speed
        </h2>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-[var(--surface-variant)]/60 p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-[var(--on-surface-variant)]">
              <ArrowDown className="w-3.5 h-3.5 text-[var(--primary)]" />
              Download
            </div>
            <p className="font-mono tabular-nums text-lg font-semibold mt-1">
              {formatBitrate(traffic.downloadSpeedBps)}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--surface-variant)]/60 p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-[var(--on-surface-variant)]">
              <ArrowUp className="w-3.5 h-3.5 text-[var(--secondary)]" />
              Upload
            </div>
            <p className="font-mono tabular-nums text-lg font-semibold mt-1">
              {formatBitrate(traffic.uploadSpeedBps)}
            </p>
          </div>
        </div>
      </div>

      {/* Volume cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <VolumeCard
          title="This session"
          down={traffic.sessionDownloadBytes}
          up={traffic.sessionUploadBytes}
        />
        <VolumeCard
          title={`Today (${traffic.todayKey})`}
          down={traffic.todayDownloadBytes}
          up={traffic.todayUploadBytes}
        />
        <VolumeCard
          title="All time"
          down={traffic.totalDownloadBytes}
          up={traffic.totalUploadBytes}
        />
      </div>

      <button
        type="button"
        onClick={clearStatistics}
        className="w-full py-2.5 rounded-xl border border-[var(--outline)] text-sm font-semibold text-[var(--on-surface)] hover:bg-[var(--surface-variant)] transition-colors cursor-pointer"
      >
        Clear statistics
      </button>

      {/* Server History Summary */}
      <div className="rounded-2xl bg-[var(--surface)] border border-[var(--outline-subtle)] overflow-hidden">
        <div className="px-5 py-3.5 flex items-center justify-between border-b border-[var(--outline-subtle)]">
          <h2 className="font-display text-sm font-semibold text-[var(--on-surface)]">
            Recent Server History ({history.length})
          </h2>
          {history.length > 0 && (
            <button
              type="button"
              onClick={clearHistory}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--on-surface-variant)] hover:text-[var(--error)] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
          )}
        </div>
        {history.length === 0 ? (
          <p className="px-5 py-6 text-sm text-[var(--on-surface-variant)] text-center">
            No connection attempts recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-[var(--on-surface-variant)] border-b border-[var(--outline-subtle)]">
                  <th className="px-5 py-2.5 font-medium">Server</th>
                  <th className="px-3 py-2.5 font-medium">Protocol</th>
                  <th className="px-3 py-2.5 font-medium">Network</th>
                  <th className="px-3 py-2.5 font-medium text-right">OK / Fail</th>
                  <th className="px-5 py-2.5 font-medium text-right">Last seen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--outline-subtle)] font-mono tabular-nums">
                {history.slice(0, 15).map((h, i) => (
                  <tr key={`${h.serverKey}-${h.protocol}-${h.networkType}-${i}`}>
                    <td className="px-5 py-2.5 text-[var(--on-surface)]">{h.hostname}</td>
                    <td className="px-3 py-2.5 text-[var(--on-surface-variant)]">
                      {h.protocol.replace(/_/g, ' ')}
                    </td>
                    <td className="px-3 py-2.5 text-[var(--on-surface-variant)]">
                      {h.networkType === 'WIFI' ? 'Wi-Fi' : 'Mobile'}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <span className="text-[var(--good-status)]">{h.successes}</span>
                      {' / '}
                      <span className="text-[var(--error)]">{h.failures}</span>
                    </td>
                    <td className="px-5 py-2.5 text-right text-[var(--on-surface-variant)]">
                      {new Date(h.lastOutcomeAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

const VolumeCard: React.FC<{ title: string; down: number; up: number }> = ({
  title,
  down,
  up,
}) => (
  <div className="rounded-2xl bg-[var(--surface)] border border-[var(--outline-subtle)] p-4 space-y-2.5">
    <h3 className="text-xs font-semibold text-[var(--on-surface-variant)]">{title}</h3>
    <div className="flex items-center justify-between text-sm">
      <span className="inline-flex items-center gap-1.5 text-[var(--on-surface-variant)]">
        <ArrowDown className="w-3.5 h-3.5 text-[var(--primary)]" />
        Down
      </span>
      <span className="font-mono tabular-nums font-medium">{formatBytes(down)}</span>
    </div>
    <div className="flex items-center justify-between text-sm pt-2 border-t border-[var(--outline-subtle)]">
      <span className="inline-flex items-center gap-1.5 text-[var(--on-surface-variant)]">
        <ArrowUp className="w-3.5 h-3.5 text-[var(--secondary)]" />
        Up
      </span>
      <span className="font-mono tabular-nums font-medium">{formatBytes(up)}</span>
    </div>
  </div>
);
