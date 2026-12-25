import React from 'react';
import { ArrowLeft, Copy } from 'lucide-react';
import { useVpnApp } from '../context/VpnAppContext';
import type { VpnServer } from '../types/vpn';
import { calculateDisplayHostname } from '../lib/csv';

export const L2tpGuideScreen: React.FC<{ server: VpnServer }> = ({ server }) => {
  const { closeL2tpGuide, showToast } = useVpnApp();
  const endpoint = calculateDisplayHostname(server);

  const copyField = async (label: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      showToast(`${label} copied`, 'success');
    } catch {
      showToast('Copy failed', 'error');
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-4 sm:py-6 space-y-5">
      <button
        type="button"
        onClick={closeL2tpGuide}
        className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--on-surface)] hover:text-[var(--primary)] px-2 py-1.5 -ml-2 rounded-lg hover:bg-[var(--surface-variant)] transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>

      <div>
        <h1 className="font-display text-xl font-bold text-[var(--on-surface)]">
          L2TP/IPsec Setup — {server.hostName}
        </h1>
        <p className="text-sm text-[var(--on-surface-variant)] mt-1">
          Enter these values into your operating system&apos;s built-in L2TP/IPsec VPN editor. Note: Android 13+ removed legacy built-in L2TP/IPsec support; use SoftEther, OpenVPN, or SSTP on newer releases.
        </p>
      </div>

      <img
        src="/add_vpn_connection.jpg"
        alt="Adding an L2TP/IPsec VPN connection"
        className="w-full rounded-2xl border border-[var(--outline-subtle)] object-cover"
      />

      <div className="space-y-2.5">
        <CopyValueCard label="Server address (Endpoint)" value={endpoint} onCopy={() => void copyField('Endpoint', endpoint)} />
        <CopyValueCard label="IPsec Pre-shared key" value="vpn" onCopy={() => void copyField('Pre-shared key', 'vpn')} />
        <CopyValueCard label="Username" value="vpn" onCopy={() => void copyField('Username', 'vpn')} />
        <CopyValueCard label="Password" value="vpn" onCopy={() => void copyField('Password', 'vpn')} />
      </div>

      <img
        src="/connected_vpn.jpg"
        alt="Connected VPN confirmation example"
        className="w-full rounded-2xl border border-[var(--outline-subtle)] object-cover"
      />
    </div>
  );
};

const CopyValueCard: React.FC<{ label: string; value: string; onCopy: () => void }> = ({
  label,
  value,
  onCopy,
}) => (
  <div className="rounded-2xl bg-[var(--surface)] border border-[var(--outline-subtle)] px-5 py-3.5 flex items-center justify-between gap-4">
    <div className="min-w-0">
      <p className="text-xs text-[var(--on-surface-variant)]">{label}</p>
      <p className="font-mono text-lg font-bold text-[var(--primary)] truncate mt-0.5">{value}</p>
    </div>
    <button
      type="button"
      onClick={onCopy}
      className="p-2.5 rounded-xl text-[var(--on-surface-variant)] hover:text-[var(--on-surface)] hover:bg-[var(--surface-variant)] cursor-pointer shrink-0"
      aria-label={`Copy ${label}`}
    >
      <Copy className="w-4 h-4" />
    </button>
  </div>
);
