import React, { useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { useVpnApp, type UpdateCheckDecision } from '../context/VpnAppContext';
import { CURRENT_APP_VERSION_CODE, CURRENT_APP_VERSION_NAME } from '../types/vpn';
import { ModalSheet, SettingsCard } from '../components/Common';

export const AboutScreen: React.FC = () => {
  const { checkForUpdates } = useVpnApp();
  const [busy, setBusy] = useState(false);
  const [decision, setDecision] = useState<UpdateCheckDecision | null>(null);

  const handleCheck = async () => {
    if (busy) return;
    setBusy(true);
    const result = await checkForUpdates();
    setDecision(result);
    setBusy(false);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-4 sm:py-6 space-y-4 pb-12">
      <h1 className="font-display text-lg font-bold tracking-tight text-[var(--on-surface)]">
        About
      </h1>

      {/* Identity card */}
      <div className="rounded-2xl bg-[var(--surface)] border border-[var(--outline-subtle)] p-6 flex flex-col items-center text-center">
        <img
          src="/ic_app_logo.png"
          alt="VPN Gate Connector logo"
          className="w-20 h-20 rounded-2xl object-cover shadow-sm"
        />
        <h2 className="font-display text-xl font-bold mt-3 text-[var(--on-surface)]">
          VPN Gate Connector (VpnM)
        </h2>
        <p className="text-sm font-mono tabular-nums text-[var(--on-surface-variant)] mt-1">
          Version {CURRENT_APP_VERSION_NAME} (build {CURRENT_APP_VERSION_CODE})
        </p>
        <p className="text-xs text-[var(--on-surface-variant)] mt-1">
          GNU General Public License v3.0
        </p>
      </div>

      {/* Update check */}
      <SettingsCard title="Updates">
        <button
          type="button"
          onClick={() => void handleCheck()}
          disabled={busy}
          className="w-full px-5 py-4 flex items-center justify-between gap-4 hover:bg-[var(--surface-variant)]/50 transition-colors text-left cursor-pointer disabled:opacity-60"
        >
          <div>
            <p className="text-sm font-semibold text-[var(--primary)]">Check for updates</p>
            <p className="text-xs text-[var(--on-surface-variant)] mt-0.5">
              {busy
                ? 'Checking release manifest…'
                : `Current: ${CURRENT_APP_VERSION_NAME} (${CURRENT_APP_VERSION_CODE})`}
            </p>
          </div>
          <RefreshCw className={`w-4.5 h-4.5 text-[var(--primary)] ${busy ? 'animate-spin' : ''}`} />
        </button>
      </SettingsCard>

      {/* Protocols & architecture */}
      <SettingsCard title="VPN Protocols">
        <div className="px-5 py-4 space-y-2 text-sm text-[var(--on-surface-variant)] leading-relaxed">
          <p>
            VpnM is a multi-protocol client for the public VPN Gate network and private servers, supporting SoftEther VPN (TCP/UDP), OpenVPN (TCP/UDP), Microsoft SSTP (HTTPS/TLS), and manual L2TP/IPsec setup guides.
          </p>
          <p>
            Auto Mode evaluates server quality, historical success rates, local OpenVPN profile readiness, and per-server rapid-drop quarantine rules using separate Wi-Fi and Mobile Data protocol priority profiles.
          </p>
          <a
            href="https://www.vpngate.net/en/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--link)] hover:underline pt-1"
          >
            VPN Gate directory <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </SettingsCard>

      {/* Sources & CSV */}
      <SettingsCard title="Server Discovery & CSV Schema">
        <div className="px-5 py-4 space-y-2 text-sm text-[var(--on-surface-variant)] leading-relaxed">
          <p>
            This web client ships the repository&apos;s real 29-column RFC-4180 <code className="font-mono text-xs">Servers.csv</code> snapshot (schema v1.0) and supports importing both extended VpnM CSV and standard VPN Gate API CSV files up to 1 MiB / 2,000 rows.
          </p>
          <p>
            Manual and starred servers are protected from retention-cap pruning.
          </p>
        </div>
      </SettingsCard>

      {/* Maintainer */}
      <SettingsCard title="Development">
        <div className="px-5 py-4 space-y-1">
          <p className="text-xs text-[var(--on-surface-variant)]">Maintainer</p>
          <p className="text-sm font-semibold text-[var(--on-surface)]">Morteza Taheri</p>
          <a
            href="https://github.com/morteza-taheri/VpnM"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--link)] hover:underline pt-2"
          >
            github.com/morteza-taheri/VpnM <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </SettingsCard>

      {/* Open-source components */}
      <SettingsCard title="Open-Source Components">
        <LicenseRow name="GNU GPL v3.0" url="https://www.gnu.org/licenses/gpl-3.0.html" />
        <LicenseRow name="OpenVPN for Android (ics-openvpn)" url="https://github.com/schwabe/ics-openvpn" />
        <LicenseRow name="Open SSTP Client (kittoku)" url="https://github.com/kittoku/Open-SSTP-Client" />
        <LicenseRow name="SoftEther VPN" url="https://www.softether.org/" />
      </SettingsCard>

      {/* Update check modal */}
      <ModalSheet
        open={Boolean(decision)}
        onClose={() => setDecision(null)}
        title={
          decision?.status === 'update-available'
            ? 'Update Available'
            : decision?.status === 'up-to-date'
              ? 'Up to Date'
              : 'Update Check Failed'
        }
      >
        {decision?.status === 'up-to-date' && (
          <div className="space-y-3 text-sm">
            <p className="text-[var(--on-surface-variant)]">
              You are running the latest version: <strong>{decision.manifest.versionName}</strong> (build {decision.manifest.versionCode}).
            </p>
            <p className="text-xs text-[var(--on-surface-variant)]">{decision.manifest.notes}</p>
          </div>
        )}
        {decision?.status === 'update-available' && (
          <div className="space-y-4 text-sm">
            <p>
              Version <strong>{decision.manifest.versionName}</strong> (build {decision.manifest.versionCode}) is available.
            </p>
            <p className="text-xs text-[var(--on-surface-variant)]">{decision.manifest.notes}</p>
            <a
              href={decision.manifest.releasePageUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--primary)] text-[var(--on-primary)] text-xs font-semibold"
            >
              Open release page <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}
        {decision?.status === 'error' && (
          <p className="text-sm text-[var(--error)]">{decision.message}</p>
        )}
      </ModalSheet>
    </div>
  );
};

const LicenseRow: React.FC<{ name: string; url: string }> = ({ name, url }) => (
  <a
    href={url}
    target="_blank"
    rel="noreferrer"
    className="px-5 py-3 flex items-center justify-between gap-3 text-sm text-[var(--primary)] hover:bg-[var(--surface-variant)]/50 transition-colors"
  >
    <span>{name}</span>
    <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-70" />
  </a>
);
