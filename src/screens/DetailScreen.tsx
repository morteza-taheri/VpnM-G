import React, { useState } from 'react';
import {
  ArrowLeft,
  Download,
  ExternalLink,
  MessageSquare,
  Star,
} from 'lucide-react';
import { useVpnApp } from '../context/VpnAppContext';
import type { ManualProtocol, VpnServer } from '../types/vpn';
import {
  calculateDisplayHostname,
  hasOpenVpnProfile,
  hasSoftEther,
  serverIdentity,
} from '../lib/csv';
import {
  formatBytes,
  formatNumber,
  formatSpeedMbps,
  formatUptimeLong,
} from '../lib/format';
import { FlagBadge, ModalSheet, ProtocolLabel } from '../components/Common';

interface ProtocolOption {
  protocol: ManualProtocol;
  label: string;
  detail: string;
}

export const DetailScreen: React.FC<{ server: VpnServer }> = ({ server }) => {
  const {
    closeServerDetail,
    favourites,
    toggleFavourite,
    runState,
    connectManual,
    stopConnection,
    downloadOvpnProfile,
    openL2tpGuide,
  } = useVpnApp();

  const [showProtocolModal, setShowProtocolModal] = useState(false);
  const [showOvpnChoice, setShowOvpnChoice] = useState(false);
  const [showMessageModal, setShowMessageModal] = useState(false);

  const isThisActive =
    (runState.kind === 'connected' || runState.kind === 'connecting') &&
    serverIdentity(runState.server) === serverIdentity(server);
  const isConnected = isThisActive && runState.kind === 'connected';
  const isConnecting = isThisActive && runState.kind === 'connecting';

  const canOvpn = hasOpenVpnProfile(server);
  const displayHost = calculateDisplayHostname(server);

  const protocolOptions: ProtocolOption[] = [];
  if (server.seUdpSupported || server.seUdpPort > 0) {
    protocolOptions.push({
      protocol: 'SOFTETHER_UDP',
      label: 'SoftEther over UDP',
      detail: server.seUdpPort > 0 ? `Port ${server.seUdpPort} (NAT-T / UDP)` : 'UDP acceleration enabled',
    });
  }
  if (server.seTcpPort > 0) {
    protocolOptions.push({
      protocol: 'SOFTETHER_TCP',
      label: 'SoftEther over TCP',
      detail: `Port ${server.seTcpPort}`,
    });
  }
  if (server.openVpnUdpPort > 0 && canOvpn) {
    protocolOptions.push({
      protocol: 'OPENVPN_UDP',
      label: 'OpenVPN over UDP',
      detail: `Port ${server.openVpnUdpPort} · Embedded profile ready`,
    });
  }
  if (server.openVpnTcpPort > 0 && canOvpn) {
    protocolOptions.push({
      protocol: 'OPENVPN_TCP',
      label: 'OpenVPN over TCP',
      detail: `Port ${server.openVpnTcpPort} · Embedded profile ready`,
    });
  }
  if (server.sstpSupported) {
    protocolOptions.push({
      protocol: 'MS_SSTP',
      label: 'Microsoft SSTP',
      detail: `${server.sstpHostname || displayHost}:${server.sstpPort || 443}`,
    });
  }

  const handleConnectClick = () => {
    if (isThisActive) {
      stopConnection();
      return;
    }
    if (protocolOptions.length === 1) {
      connectManual(server, protocolOptions[0].protocol);
    } else if (protocolOptions.length > 1) {
      setShowProtocolModal(true);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-4 sm:py-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={closeServerDetail}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--on-surface)] hover:text-[var(--primary)] px-2 py-1.5 -ml-2 rounded-lg hover:bg-[var(--surface-variant)] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Servers
        </button>
        <button
          type="button"
          onClick={() => toggleFavourite(server.hostName)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
            favourites.has(server.hostName)
              ? 'border-[var(--primary)] text-[var(--primary)] bg-[var(--primary-container)]/40'
              : 'border-[var(--outline)] text-[var(--on-surface-variant)]'
          }`}
        >
          <Star
            className="w-3.5 h-3.5"
            fill={favourites.has(server.hostName) ? 'currentColor' : 'none'}
          />
          {favourites.has(server.hostName) ? 'Starred' : 'Star'}
        </button>
      </div>

      {/* Header card */}
      <div className="rounded-2xl bg-[var(--surface)] border border-[var(--outline-subtle)] p-5 flex items-center gap-4">
        <FlagBadge countryCode={server.countryShort} size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-xl font-bold text-[var(--on-surface)] truncate">
            {server.countryLong}
          </h1>
          <p className="text-sm text-[var(--on-surface-variant)] truncate mt-0.5">
            {displayHost}
          </p>
          <p className="text-xs font-mono tabular-nums text-[var(--on-surface-variant)] mt-0.5">
            {server.ip}
          </p>
        </div>
      </div>

      {/* Protocol badges */}
      <div className="flex flex-wrap gap-2">
        {server.openVpnTcpPort > 0 && <ProtocolLabel label={`OpenVPN TCP ${server.openVpnTcpPort}`} />}
        {server.openVpnUdpPort > 0 && <ProtocolLabel label={`OpenVPN UDP ${server.openVpnUdpPort}`} />}
        {server.seTcpPort > 0 && <ProtocolLabel label={`SoftEther TCP ${server.seTcpPort}`} />}
        {server.seUdpSupported && (
          <ProtocolLabel
            label={server.seUdpPort > 0 ? `SoftEther UDP ${server.seUdpPort}` : 'SoftEther UDP'}
          />
        )}
        {hasSoftEther(server) && server.seTcpPort === 0 && !server.seUdpSupported && (
          <ProtocolLabel label="SoftEther" />
        )}
        {server.sstpSupported && (
          <ProtocolLabel label={`SSTP ${server.sstpPort > 0 ? server.sstpPort : 443}`} />
        )}
        {server.l2tpSupported && <ProtocolLabel label="L2TP/IPsec" />}
      </div>

      {/* Server facts */}
      <div className="rounded-2xl bg-[var(--surface)] border border-[var(--outline-subtle)] divide-y divide-[var(--outline-subtle)]">
        <FactRow label="Quality score" value={`${server.qualityScore ?? 0} / 100`} mono />
        <FactRow label="VPN Gate score" value={formatNumber(server.score)} mono />
        <FactRow label="Speed" value={`${formatSpeedMbps(server.speed)} Mbps`} mono />
        <FactRow label="Ping" value={server.ping >= 0 ? `${server.ping} ms` : 'Unknown'} mono />
        <FactRow label="Active sessions" value={formatNumber(server.numVpnSessions)} mono />
        <FactRow label="Uptime" value={formatUptimeLong(server.uptime)} mono />
        <FactRow label="Operator" value={server.operator || '—'} />
        <FactRow label="Total users" value={formatNumber(server.totalUsers)} mono />
        <FactRow label="Total traffic" value={formatBytes(server.totalTraffic)} mono />
        <FactRow label="Logging policy" value={server.logType || '—'} />
        <FactRow label="Source" value={server.sourceTag || '—'} />
      </div>

      {/* Operator message if available */}
      {server.message && server.message.trim().length > 0 && (
        <button
          type="button"
          onClick={() => setShowMessageModal(true)}
          className="w-full rounded-2xl bg-[var(--surface)] border border-[var(--outline-subtle)] px-4 py-3 flex items-center gap-2.5 text-sm font-medium text-[var(--primary)] hover:bg-[var(--surface-variant)] transition-colors cursor-pointer"
        >
          <MessageSquare className="w-4 h-4 shrink-0" />
          View operator message
        </button>
      )}

      {/* Actions */}
      <div className="rounded-2xl bg-[var(--surface)] border border-[var(--outline-subtle)] p-5 space-y-3">
        {isThisActive && (
          <p className="text-xs font-medium text-[var(--on-surface-variant)]">
            {isConnected && runState.kind === 'connected'
              ? `Connected via ${runState.protocol?.replace(/_/g, ' ') ?? 'VPN'} · Assigned IP: ${runState.assignedIp}`
              : 'Connecting to this server…'}
          </p>
        )}

        <button
          type="button"
          disabled={!isThisActive && protocolOptions.length === 0}
          onClick={handleConnectClick}
          className={`w-full h-12 rounded-xl font-semibold text-sm transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
            isConnected
              ? 'bg-[var(--error)] text-white'
              : isConnecting
                ? 'bg-[var(--auto-connecting)] text-slate-950'
                : 'bg-[var(--primary)] text-[var(--on-primary)]'
          }`}
        >
          {isConnected
            ? 'Disconnect'
            : isConnecting
              ? 'Cancel connection'
              : protocolOptions.length === 0
                ? 'No automated protocol available'
                : 'Connect to this server'}
        </button>

        {canOvpn && (
          <button
            type="button"
            onClick={() => {
              if (server.openVpnTcpPort > 0 && server.openVpnUdpPort > 0) {
                setShowOvpnChoice(true);
              } else {
                downloadOvpnProfile(server);
              }
            }}
            className="w-full py-2.5 rounded-xl border border-[var(--outline)] text-sm font-semibold text-[var(--on-surface)] hover:bg-[var(--surface-variant)] flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Save OpenVPN config (.ovpn)
          </button>
        )}

        {server.l2tpSupported && (
          <button
            type="button"
            onClick={() => openL2tpGuide(server)}
            className="w-full py-2.5 rounded-xl border border-[var(--outline)] text-sm font-semibold text-[var(--on-surface)] hover:bg-[var(--surface-variant)] cursor-pointer"
          >
            L2TP/IPsec manual setup guide
          </button>
        )}

        {isConnected && (
          <a
            href="https://www.whatismyip.com/"
            target="_blank"
            rel="noreferrer"
            className="w-full py-1.5 text-xs font-semibold text-[var(--link)] flex items-center justify-center gap-1.5 hover:underline"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Check public IP
          </a>
        )}
      </div>

      {/* Protocol selection modal */}
      <ModalSheet
        open={showProtocolModal}
        onClose={() => setShowProtocolModal(false)}
        title="Choose VPN Protocol"
      >
        <div className="space-y-2">
          {protocolOptions.map((opt) => (
            <button
              key={opt.protocol}
              type="button"
              onClick={() => {
                setShowProtocolModal(false);
                connectManual(server, opt.protocol);
              }}
              className="w-full p-3.5 rounded-xl border border-[var(--outline-subtle)] hover:border-[var(--primary)] hover:bg-[var(--surface-variant)] text-left transition-colors cursor-pointer"
            >
              <p className="text-sm font-semibold text-[var(--on-surface)]">{opt.label}</p>
              <p className="text-xs text-[var(--on-surface-variant)] mt-0.5">{opt.detail}</p>
            </button>
          ))}
        </div>
      </ModalSheet>

      {/* OpenVPN TCP/UDP choice */}
      <ModalSheet
        open={showOvpnChoice}
        onClose={() => setShowOvpnChoice(false)}
        title="Save OpenVPN Config"
      >
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => {
              downloadOvpnProfile(server, 'tcp');
              setShowOvpnChoice(false);
            }}
            className="w-full p-3.5 rounded-xl border border-[var(--outline-subtle)] hover:border-[var(--primary)] hover:bg-[var(--surface-variant)] text-left cursor-pointer"
          >
            <p className="text-sm font-semibold">Use TCP (port {server.openVpnTcpPort})</p>
            <p className="text-xs text-[var(--on-surface-variant)]">Better firewall compatibility</p>
          </button>
          <button
            type="button"
            onClick={() => {
              downloadOvpnProfile(server, 'udp');
              setShowOvpnChoice(false);
            }}
            className="w-full p-3.5 rounded-xl border border-[var(--outline-subtle)] hover:border-[var(--primary)] hover:bg-[var(--surface-variant)] text-left cursor-pointer"
          >
            <p className="text-sm font-semibold">Use UDP (port {server.openVpnUdpPort})</p>
            <p className="text-xs text-[var(--on-surface-variant)]">Lower overhead and faster throughput</p>
          </button>
        </div>
      </ModalSheet>

      {/* Operator Message */}
      <ModalSheet
        open={showMessageModal}
        onClose={() => setShowMessageModal(false)}
        title="Operator Message"
      >
        <p className="text-sm whitespace-pre-wrap text-[var(--on-surface)]">{server.message}</p>
      </ModalSheet>
    </div>
  );
};

const FactRow: React.FC<{ label: string; value: string; mono?: boolean }> = ({
  label,
  value,
  mono,
}) => (
  <div className="px-5 py-3 flex items-center justify-between gap-4">
    <span className="text-sm text-[var(--on-surface-variant)]">{label}</span>
    <span
      className={`text-sm font-medium text-[var(--on-surface)] text-right break-all ${
        mono ? 'font-mono tabular-nums' : ''
      }`}
    >
      {value}
    </span>
  </div>
);
