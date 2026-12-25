import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { useVpnApp } from '../context/VpnAppContext';
import type { AutoModeProtocol, NetworkProfile } from '../types/vpn';
import {
  ALL_AUTOMATABLE_PROTOCOLS,
  AUTO_PROTOCOL_META,
  DEFAULT_EXCLUDED_APPS,
  DNS_PRESETS,
  SERVER_UPDATE_INTERVAL_OPTIONS,
  getDnsPresetId,
} from '../lib/defaults';
import { serverIdentity } from '../lib/csv';
import { validateCidrList } from '../lib/format';
import { ModalSheet, SettingsCard, ToggleSwitch } from '../components/Common';

export const SettingsScreen: React.FC = () => {
  const {
    settings,
    updateSettings,
    emergencySources,
    addEmergencySource,
    toggleEmergencySource,
    removeEmergencySource,
    manualServers,
    importCsvText,
    removeManualServer,
    excludedApps,
    toggleExcludedApp,
    addCustomExcludedApp,
    clearTransientCache,
    purgeCollectedServers,
    openServerDetail,
    showToast,
  } = useVpnApp();

  const [protocolEditorProfile, setProtocolEditorProfile] = useState<NetworkProfile | null>(null);
  const [showExcludedApps, setShowExcludedApps] = useState(false);
  const [customPkgInput, setCustomPkgInput] = useState('');
  const [showPurgeConfirm, setShowPurgeConfirm] = useState(false);

  // Split routing CIDR validation
  const [cidrDraft, setCidrDraft] = useState(settings.splitRoutingBypassCidrs);
  const cidrCheck = useMemo(() => validateCidrList(cidrDraft), [cidrDraft]);

  // Emergency sources form
  const [srcLabel, setSrcLabel] = useState('');
  const [srcUrl, setSrcUrl] = useState('');

  // Manual CSV import
  const [csvInput, setCsvInput] = useState('');
  const [importSummary, setImportSummary] = useState<{ ok: boolean; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const dnsPresetId = getDnsPresetId(settings.dns1, settings.dns2);

  const handleSaveCidrs = () => {
    if (cidrCheck.invalid.length > 0) {
      showToast(`Invalid CIDR(s): ${cidrCheck.invalid.slice(0, 2).join(', ')}`, 'error');
      return;
    }
    const canonical = cidrCheck.valid.join('\n');
    setCidrDraft(canonical);
    updateSettings({ splitRoutingBypassCidrs: canonical });
    showToast(`Saved ${cidrCheck.valid.length} bypass CIDR rule(s).`, 'success');
  };

  const handleRunCsvImport = (text: string) => {
    const result = importCsvText(text);
    if (result.ok) {
      const rejectNote =
        result.rejectedCount > 0
          ? ` (${result.rejectedCount} rejected: ${result.rejectedReasons.join(', ')})`
          : '';
      const msg = `Imported ${result.servers.length} server(s) from ${result.format}${rejectNote}.`;
      setImportSummary({ ok: true, text: msg });
      showToast(`Imported ${result.servers.length} server(s)`, 'success');
      setCsvInput('');
    } else {
      setImportSummary({ ok: false, text: result.detail });
      showToast(result.detail, 'error');
    }
  };

  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_048_576) {
      const msg = `File exceeds 1 MiB limit (${(file.size / 1024).toFixed(1)} KiB).`;
      setImportSummary({ ok: false, text: msg });
      showToast(msg, 'error');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      handleRunCsvImport(String(reader.result ?? ''));
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-4 sm:py-6 space-y-5 pb-12">
      <div>
        <h1 className="font-display text-lg font-bold tracking-tight text-[var(--on-surface)]">
          Settings
        </h1>
        <p className="text-xs text-[var(--on-surface-variant)] mt-0.5">
          All preferences are saved locally in your browser.
        </p>
      </div>

      {/* 1. Status & Notifications */}
      <SettingsCard title="Status & Notifications">
        <SwitchRow
          title="Speed & traffic in notification"
          subtitle="Show live download/upload rates in the VPN notification."
          checked={settings.notifySpeed}
          onChange={(v) => updateSettings({ notifySpeed: v })}
        />
        <SwitchRow
          title="Disconnect & error alerts"
          subtitle="Alert when an active tunnel drops unexpectedly or fails."
          checked={settings.notifyDisconnectErrors}
          onChange={(v) => updateSettings({ notifyDisconnectErrors: v })}
        />
        <SwitchRow
          title="Auto Mode progress notification"
          subtitle="Show candidate scan progress while Auto Mode is connecting."
          checked={settings.notifyAutoModeProgress}
          onChange={(v) => updateSettings({ notifyAutoModeProgress: v })}
        />
        <SwitchRow
          title="Use hostname to connect"
          subtitle="Connect using the .opengw.net hostname instead of raw IP."
          checked={settings.useDomainToConnect}
          onChange={(v) => updateSettings({ useDomainToConnect: v })}
        />
      </SettingsCard>

      {/* 2. Custom DNS */}
      <SettingsCard title="DNS Settings">
        <SwitchRow
          title="Use custom DNS"
          subtitle="Override the server-provided resolver inside the VPN tunnel."
          checked={settings.useCustomDns}
          onChange={(v) => updateSettings({ useCustomDns: v })}
        />
        {settings.useCustomDns && (
          <div className="px-5 py-4 space-y-3">
            <div className="flex flex-wrap gap-2">
              {DNS_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    updateSettings({ dns1: preset.primary, dns2: preset.secondary })
                  }
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    dnsPresetId === preset.id
                      ? 'bg-[var(--primary)] text-[var(--on-primary)] border-[var(--primary)]'
                      : 'border-[var(--outline)] text-[var(--on-surface-variant)] hover:bg-[var(--surface-variant)]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
              {dnsPresetId === 'CUSTOM' && (
                <span className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-[var(--secondary)] text-[var(--secondary)]">
                  Custom
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs font-medium text-[var(--on-surface-variant)]">
                  Primary DNS
                </span>
                <input
                  type="text"
                  value={settings.dns1}
                  onChange={(e) => updateSettings({ dns1: e.target.value })}
                  className="mt-1 w-full h-10 px-3 rounded-xl bg-[var(--bg)] border border-[var(--outline)] text-sm font-mono"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[var(--on-surface-variant)]">
                  Secondary DNS
                </span>
                <input
                  type="text"
                  value={settings.dns2}
                  onChange={(e) => updateSettings({ dns2: e.target.value })}
                  className="mt-1 w-full h-10 px-3 rounded-xl bg-[var(--bg)] border border-[var(--outline)] text-sm font-mono"
                />
              </label>
            </div>
          </div>
        )}
      </SettingsCard>

      {/* 3. Split Routing */}
      <SettingsCard
        title="Split Routing (IP/CIDR)"
        description="Destination-IP bypass rules. Domain-based routing is inactive in this release."
      >
        <SwitchRow
          title="Enable IP/CIDR split routing"
          subtitle="Bypass configured IPv4/IPv6 prefixes outside the VPN tunnel."
          checked={settings.splitRoutingEnabled}
          onChange={(v) => updateSettings({ splitRoutingEnabled: v })}
        />
        {settings.splitRoutingEnabled && (
          <>
            <SwitchRow
              title="Include Iranian IP prefix feed"
              subtitle="Uses ipverse/country-ip-blocks (CC0-1.0) last-known-good snapshot."
              checked={settings.useIranIpSource}
              onChange={(v) => updateSettings({ useIranIpSource: v })}
            />
            <div className="px-5 py-4 space-y-2.5">
              <label className="block">
                <span className="text-xs font-medium text-[var(--on-surface-variant)]">
                  Custom bypass CIDRs (comma or newline separated, max 256)
                </span>
                <textarea
                  rows={3}
                  value={cidrDraft}
                  onChange={(e) => setCidrDraft(e.target.value)}
                  placeholder="192.168.1.0/24&#10;10.0.0.0/8"
                  className="mt-1.5 w-full p-3 rounded-xl bg-[var(--bg)] border border-[var(--outline)] text-xs font-mono"
                />
              </label>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-[var(--on-surface-variant)] font-mono tabular-nums">
                  {cidrCheck.valid.length} valid
                  {cidrCheck.invalid.length > 0 && (
                    <span className="text-[var(--error)] ml-2">
                      · {cidrCheck.invalid.length} invalid
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={handleSaveCidrs}
                  className="px-3.5 py-1.5 rounded-xl bg-[var(--primary)] text-[var(--on-primary)] text-xs font-semibold cursor-pointer"
                >
                  Save rules
                </button>
              </div>
            </div>
          </>
        )}
      </SettingsCard>

      {/* 4. Auto Mode */}
      <SettingsCard title="Auto Mode & Connections">
        <ActionRow
          title="Protocol priority — Wi-Fi"
          subtitle={
            settings.autoProtocolOrderWifi.length > 0
              ? settings.autoProtocolOrderWifi.map((p) => AUTO_PROTOCOL_META[p].label).join(' → ')
              : 'None enabled'
          }
          onClick={() => setProtocolEditorProfile('WIFI')}
        />
        <ActionRow
          title="Protocol priority — Mobile Data"
          subtitle={
            settings.autoProtocolOrderMobile.length > 0
              ? settings.autoProtocolOrderMobile.map((p) => AUTO_PROTOCOL_META[p].label).join(' → ')
              : 'None enabled'
          }
          onClick={() => setProtocolEditorProfile('MOBILE_DATA')}
        />
        <RangeRow
          title="Attempt timeout"
          subtitle="5–30 seconds per server attempt"
          value={settings.autoAttemptTimeoutSec}
          min={5}
          max={30}
          unit="s"
          onChange={(v) => updateSettings({ autoAttemptTimeoutSec: v })}
        />
        <RangeRow
          title="Max attempts per server"
          subtitle="Retry budget before moving to next server"
          value={settings.autoMaxAttemptsPerServer}
          min={1}
          max={10}
          unit=""
          onChange={(v) => updateSettings({ autoMaxAttemptsPerServer: v })}
        />
        <RangeRow
          title="SoftEther max TCP connections"
          subtitle="1–32 parallel sockets (default 8)"
          value={settings.softetherMaxConnections}
          min={1}
          max={32}
          unit=""
          onChange={(v) => updateSettings({ softetherMaxConnections: v })}
        />
        <RangeRow
          title="Server list capacity"
          subtitle="10–2,000 retained servers (manual & starred are protected)"
          value={settings.serverListCap}
          min={10}
          max={2000}
          step={10}
          unit=""
          onChange={(v) => updateSettings({ serverListCap: v })}
        />
        <ActionRow
          title="Excluded apps (per-app split tunnel)"
          subtitle={`${excludedApps.length} package(s) excluded`}
          onClick={() => setShowExcludedApps(true)}
        />
        <ActionRow
          title="Purge collected servers"
          subtitle="Deletes collected records while preserving manual & starred entries."
          danger
          onClick={() => setShowPurgeConfirm(true)}
        />
      </SettingsCard>

      {/* 5. Cache & Discovery */}
      <SettingsCard title="Cache & Server Discovery">
        <ActionRow
          title="Clear transient cache"
          subtitle="Does not erase server database, manual entries, or preferences."
          onClick={clearTransientCache}
        />
        <div className="px-5 py-3.5 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[var(--on-surface)]">
              Auto-update interval
            </p>
            <p className="text-xs text-[var(--on-surface-variant)] mt-0.5">
              How often the server list refreshes automatically
            </p>
          </div>
          <select
            value={settings.serverUpdateIntervalHours}
            onChange={(e) =>
              updateSettings({ serverUpdateIntervalHours: Number(e.target.value) })
            }
            className="h-9 px-3 rounded-xl bg-[var(--bg)] border border-[var(--outline)] text-xs font-medium shrink-0"
          >
            {SERVER_UPDATE_INTERVAL_OPTIONS.map((opt) => (
              <option key={opt.hours} value={opt.hours}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        <RangeRow
          title="Refresh timeout"
          subtitle="10–180 seconds deadline for server list updates"
          value={settings.serverUpdateTimeoutSec}
          min={10}
          max={180}
          step={5}
          unit="s"
          onChange={(v) => updateSettings({ serverUpdateTimeoutSec: v })}
        />
        <SwitchRow
          title="Exclude Russian servers"
          subtitle="Hide RU entries from the list and Auto Mode unless starred."
          checked={settings.excludeRussia}
          onChange={(v) => updateSettings({ excludeRussia: v })}
        />
        <SwitchRow
          title="Download VPN Gate API CSV"
          subtitle="Use official CSV feed as fallback alongside HTML directory."
          checked={settings.downloadVpnGateCsv}
          onChange={(v) => updateSettings({ downloadVpnGateCsv: v })}
        />
      </SettingsCard>

      {/* 6. Emergency CSV Sources */}
      <SettingsCard
        title="Emergency CSV Sources"
        description="Optional fallback CSV feeds. Default source is seeded disabled."
      >
        <div className="divide-y divide-[var(--outline-subtle)]">
          {emergencySources.map((src) => (
            <div key={src.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-[var(--on-surface)] truncate">
                  {src.label}
                </p>
                <p className="text-xs font-mono text-[var(--on-surface-variant)] truncate mt-0.5">
                  {src.url}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <ToggleSwitch
                  checked={src.enabled}
                  onChange={() => toggleEmergencySource(src.id)}
                  label={`Toggle ${src.label}`}
                />
                {src.id !== 'default-vpnm-csv' && (
                  <button
                    type="button"
                    onClick={() => removeEmergencySource(src.id)}
                    className="p-1.5 rounded-lg text-[var(--on-surface-variant)] hover:text-[var(--error)] cursor-pointer"
                    aria-label={`Remove ${src.label}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
          <div className="px-5 py-4 space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                placeholder="Label (optional)"
                value={srcLabel}
                onChange={(e) => setSrcLabel(e.target.value)}
                className="h-9 px-3 rounded-xl bg-[var(--bg)] border border-[var(--outline)] text-xs"
              />
              <input
                type="url"
                placeholder="https://example.com/Servers.csv"
                value={srcUrl}
                onChange={(e) => setSrcUrl(e.target.value)}
                className="h-9 px-3 rounded-xl bg-[var(--bg)] border border-[var(--outline)] text-xs font-mono"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                if (!srcUrl.trim()) return;
                addEmergencySource(srcLabel, srcUrl);
                setSrcLabel('');
                setSrcUrl('');
                showToast('Emergency source added (disabled by default).', 'success');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--secondary-container)] text-[var(--on-secondary-container)] text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add source
            </button>
          </div>
        </div>
      </SettingsCard>

      {/* 7. Manual Servers & RFC-4180 CSV Import */}
      <SettingsCard
        title="Manual Servers & CSV Import"
        description="Supports VpnM extended 29-column CSV and VPN Gate API CSV (max 1 MiB, 2,000 rows)."
      >
        <div className="px-5 py-4 space-y-3">
          <textarea
            rows={4}
            value={csvInput}
            onChange={(e) => setCsvInput(e.target.value)}
            placeholder="Paste CSV text here (HostName,IP,...)"
            className="w-full p-3 rounded-xl bg-[var(--bg)] border border-[var(--outline)] text-xs font-mono"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleRunCsvImport(csvInput)}
              disabled={!csvInput.trim()}
              className="px-4 py-2 rounded-xl bg-[var(--primary)] text-[var(--on-primary)] text-xs font-semibold disabled:opacity-45 cursor-pointer"
            >
              Import pasted CSV
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[var(--outline)] text-xs font-semibold text-[var(--on-surface)] hover:bg-[var(--surface-variant)] cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload CSV file
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt,text/csv,text/plain"
              onChange={handleCsvFileUpload}
              className="hidden"
            />
          </div>
          {importSummary && (
            <p
              className={`text-xs font-medium ${
                importSummary.ok ? 'text-[var(--good-status)]' : 'text-[var(--error)]'
              }`}
            >
              {importSummary.text}
            </p>
          )}
        </div>

        {manualServers.length > 0 && (
          <div className="divide-y divide-[var(--outline-subtle)]">
            {manualServers.map((m) => {
              const id = serverIdentity(m);
              return (
                <div key={id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => openServerDetail(m)}
                    className="min-w-0 text-left cursor-pointer hover:text-[var(--primary)]"
                  >
                    <p className="text-sm font-medium truncate">{m.hostName}</p>
                    <p className="text-xs font-mono text-[var(--on-surface-variant)]">
                      {m.ip} · {m.countryLong}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeManualServer(id)}
                    className="p-1.5 rounded-lg text-[var(--on-surface-variant)] hover:text-[var(--error)] cursor-pointer"
                    aria-label={`Remove ${m.hostName}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </SettingsCard>

      {/* 8. Wi-Fi SSID History Privacy */}
      <SettingsCard title="Privacy & History">
        <SwitchRow
          title="Record Wi-Fi SSID in history"
          subtitle="Off by default. Used only for local per-network diagnostics, never routing."
          checked={settings.recordWifiSsid}
          onChange={(v) => updateSettings({ recordWifiSsid: v })}
        />
      </SettingsCard>

      {/* 9. Appearance & General */}
      <SettingsCard title="Appearance & General">
        <div className="px-5 py-3.5 flex items-center justify-between gap-4">
          <span className="text-sm font-medium">Startup screen</span>
          <select
            value={settings.startupScreen}
            onChange={(e) =>
              updateSettings({ startupScreen: Number(e.target.value) as 0 | 1 | 2 })
            }
            className="h-9 px-3 rounded-xl bg-[var(--bg)] border border-[var(--outline)] text-xs font-medium"
          >
            <option value={0}>Auto Mode</option>
            <option value={1}>Servers</option>
            <option value={2}>Status</option>
          </select>
        </div>

        <div className="px-5 py-3.5 flex items-center justify-between gap-4">
          <span className="text-sm font-medium">Language</span>
          <select
            value={settings.language}
            onChange={(e) =>
              updateSettings({ language: e.target.value as 'system' | 'en' | 'fa' })
            }
            className="h-9 px-3 rounded-xl bg-[var(--bg)] border border-[var(--outline)] text-xs font-medium"
          >
            <option value="en">English</option>
            <option value="fa">Persian (RTL)</option>
          </select>
        </div>

        <div className="px-5 py-3.5 flex items-center justify-between gap-4">
          <span className="text-sm font-medium">Theme</span>
          <div className="inline-flex rounded-xl bg-[var(--surface-variant)] p-1 border border-[var(--outline-subtle)]">
            {(
              [
                [0, 'System'],
                [1, 'Light'],
                [2, 'Dark'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => updateSettings({ theme: val })}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  settings.theme === val
                    ? 'bg-[var(--surface)] text-[var(--on-surface)] shadow-sm'
                    : 'text-[var(--on-surface-variant)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <SwitchRow
          title="Developer Mode"
          subtitle="Show the verbose Auto Mode log panel on the Auto Mode screen."
          checked={settings.developerMode}
          onChange={(v) => updateSettings({ developerMode: v })}
        />
      </SettingsCard>

      {/* Protocol Order Modal */}
      <ProtocolPriorityModal
        profile={protocolEditorProfile}
        order={
          protocolEditorProfile === 'WIFI'
            ? settings.autoProtocolOrderWifi
            : settings.autoProtocolOrderMobile
        }
        onClose={() => setProtocolEditorProfile(null)}
        onSave={(nextOrder) => {
          if (protocolEditorProfile === 'WIFI') {
            updateSettings({ autoProtocolOrderWifi: nextOrder });
          } else if (protocolEditorProfile === 'MOBILE_DATA') {
            updateSettings({ autoProtocolOrderMobile: nextOrder });
          }
          setProtocolEditorProfile(null);
        }}
      />

      {/* Excluded Apps Modal */}
      <ModalSheet
        open={showExcludedApps}
        onClose={() => setShowExcludedApps(false)}
        title="Excluded Apps"
      >
        <div className="space-y-4">
          <p className="text-xs text-[var(--on-surface-variant)]">
            Default Iranian app packages seeded from VpnM&apos;s <code className="font-mono">default_excluded_apps</code> list.
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              value={customPkgInput}
              onChange={(e) => setCustomPkgInput(e.target.value)}
              placeholder="com.example.app"
              className="flex-1 h-9 px-3 rounded-xl bg-[var(--bg)] border border-[var(--outline)] text-xs font-mono"
            />
            <button
              type="button"
              onClick={() => {
                addCustomExcludedApp(customPkgInput);
                setCustomPkgInput('');
              }}
              className="px-3.5 h-9 rounded-xl bg-[var(--primary)] text-[var(--on-primary)] text-xs font-semibold cursor-pointer"
            >
              Add
            </button>
          </div>
          <div className="divide-y divide-[var(--outline-subtle)] border border-[var(--outline-subtle)] rounded-xl overflow-hidden">
            {DEFAULT_EXCLUDED_APPS.map((app) => (
              <label
                key={app.pkg}
                className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[var(--surface-variant)]/40 cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium">{app.name}</p>
                  <p className="text-xs font-mono text-[var(--on-surface-variant)] truncate">
                    {app.pkg}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={excludedApps.includes(app.pkg)}
                  onChange={() => toggleExcludedApp(app.pkg)}
                  className="w-4 h-4 accent-[var(--primary)]"
                />
              </label>
            ))}
            {excludedApps
              .filter((p) => !DEFAULT_EXCLUDED_APPS.some((d) => d.pkg === p))
              .map((pkg) => (
                <div
                  key={pkg}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <span className="text-xs font-mono truncate">{pkg}</span>
                  <button
                    type="button"
                    onClick={() => toggleExcludedApp(pkg)}
                    className="text-xs font-medium text-[var(--error)] cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              ))}
          </div>
        </div>
      </ModalSheet>

      {/* Purge Confirmation */}
      <ModalSheet
        open={showPurgeConfirm}
        onClose={() => setShowPurgeConfirm(false)}
        title="Purge Collected Servers"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--on-surface-variant)]">
            This clears all collected server records from local state. Manually imported and starred servers are kept.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowPurgeConfirm(false)}
              className="px-4 py-2 rounded-xl border border-[var(--outline)] text-sm font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                purgeCollectedServers();
                setShowPurgeConfirm(false);
              }}
              className="px-4 py-2 rounded-xl bg-[var(--error)] text-white text-sm font-semibold cursor-pointer"
            >
              Purge
            </button>
          </div>
        </div>
      </ModalSheet>
    </div>
  );
};

const SwitchRow: React.FC<{
  title: string;
  subtitle: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}> = ({ title, subtitle, checked, onChange }) => (
  <div className="px-5 py-3.5 flex items-center justify-between gap-4">
    <div className="min-w-0">
      <p className="text-sm font-medium text-[var(--on-surface)]">{title}</p>
      <p className="text-xs text-[var(--on-surface-variant)] mt-0.5">{subtitle}</p>
    </div>
    <ToggleSwitch checked={checked} onChange={onChange} label={title} />
  </div>
);

const ActionRow: React.FC<{
  title: string;
  subtitle: string;
  danger?: boolean;
  onClick: () => void;
}> = ({ title, subtitle, danger, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full px-5 py-3.5 text-left hover:bg-[var(--surface-variant)]/50 transition-colors cursor-pointer"
  >
    <p
      className={`text-sm font-medium ${
        danger ? 'text-[var(--error)]' : 'text-[var(--on-surface)]'
      }`}
    >
      {title}
    </p>
    <p className="text-xs text-[var(--on-surface-variant)] mt-0.5">{subtitle}</p>
  </button>
);

const RangeRow: React.FC<{
  title: string;
  subtitle: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit: string;
  onChange: (v: number) => void;
}> = ({ title, subtitle, value, min, max, step = 1, unit, onChange }) => (
  <div className="px-5 py-3.5 space-y-2">
    <div className="flex items-center justify-between gap-3">
      <div>
        <p className="text-sm font-medium text-[var(--on-surface)]">{title}</p>
        <p className="text-xs text-[var(--on-surface-variant)]">{subtitle}</p>
      </div>
      <span className="font-mono tabular-nums text-sm font-semibold text-[var(--primary)] shrink-0">
        {value}
        {unit}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full accent-[var(--primary)]"
    />
  </div>
);

const ProtocolPriorityModal: React.FC<{
  profile: NetworkProfile | null;
  order: AutoModeProtocol[];
  onClose: () => void;
  onSave: (next: AutoModeProtocol[]) => void;
}> = ({ profile, order, onClose, onSave }) => {
  const [enabled, setEnabled] = useState<AutoModeProtocol[]>(order);

  React.useEffect(() => {
    if (profile) setEnabled(order);
  }, [profile, order]);

  const disabled = ALL_AUTOMATABLE_PROTOCOLS.filter((p) => !enabled.includes(p));

  const move = (idx: number, delta: number) => {
    const target = idx + delta;
    if (target < 0 || target >= enabled.length) return;
    const copy = [...enabled];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    setEnabled(copy);
  };

  const toggle = (p: AutoModeProtocol) => {
    setEnabled((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  };

  return (
    <ModalSheet
      open={Boolean(profile)}
      onClose={onClose}
      title={`Protocol Priority (${profile === 'WIFI' ? 'Wi-Fi' : 'Mobile Data'})`}
    >
      <div className="space-y-4">
        <p className="text-xs text-[var(--on-surface-variant)]">
          Auto Mode tries enabled protocols from top to bottom. L2TP/IPsec is manual-only.
        </p>

        <div className="space-y-1.5">
          {enabled.map((proto, idx) => (
            <div
              key={proto}
              className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[var(--surface-variant)] border border-[var(--outline-subtle)]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <input
                  type="checkbox"
                  checked
                  onChange={() => toggle(proto)}
                  className="w-4 h-4 accent-[var(--primary)]"
                />
                <span className="text-xs font-mono text-[var(--on-surface-variant)]">
                  {idx + 1}.
                </span>
                <span className="text-sm font-medium truncate">
                  {AUTO_PROTOCOL_META[proto].label}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => move(idx, -1)}
                  className="p-1 rounded-lg hover:bg-[var(--surface)] disabled:opacity-30 cursor-pointer"
                  aria-label="Move up"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === enabled.length - 1}
                  onClick={() => move(idx, 1)}
                  className="p-1 rounded-lg hover:bg-[var(--surface)] disabled:opacity-30 cursor-pointer"
                  aria-label="Move down"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}

          {disabled.map((proto) => (
            <div
              key={proto}
              className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl border border-[var(--outline-subtle)] opacity-75"
            >
              <input
                type="checkbox"
                checked={false}
                onChange={() => toggle(proto)}
                className="w-4 h-4 accent-[var(--primary)]"
              />
              <span className="text-sm">{AUTO_PROTOCOL_META[proto].label}</span>
              <span className="text-[11px] text-[var(--on-surface-variant)] ml-auto">
                Disabled
              </span>
            </div>
          ))}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[var(--outline)] text-sm font-medium cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onSave(enabled)}
            className="px-4 py-2 rounded-xl bg-[var(--primary)] text-[var(--on-primary)] text-sm font-semibold cursor-pointer"
          >
            Save order
          </button>
        </div>
      </div>
    </ModalSheet>
  );
};
