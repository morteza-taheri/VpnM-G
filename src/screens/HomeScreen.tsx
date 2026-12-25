import React, { useMemo, useState } from 'react';
import {
  ArrowUp,
  ArrowUpDown,
  Copy,
  Download,
  FileText,
  Filter,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useVpnApp } from '../context/VpnAppContext';
import {
  DEFAULT_SERVER_FILTER,
  type NumberFilterOperator,
  type ServerFilter,
  type SortOrder,
  type SortProperty,
  type VpnServer,
} from '../types/vpn';
import { hasSoftEther, serverIdentity } from '../lib/csv';
import { formatLastUpdated, formatNumber } from '../lib/format';
import { FlagBadge, ModalSheet, ToggleSwitch } from '../components/Common';
import { ServerCard } from '../components/ServerCard';

const OPERATORS: { id: NumberFilterOperator; label: string }[] = [
  { id: 'EQ', label: '=' },
  { id: 'GT', label: '>' },
  { id: 'GTE', label: '≥' },
  { id: 'LT', label: '<' },
  { id: 'LTE', label: '≤' },
];

function matchNumeric(value: number, target: number | null, op: NumberFilterOperator): boolean {
  if (target === null) return true;
  if (value < 0) return false;
  switch (op) {
    case 'EQ':
      return value === target;
    case 'GT':
      return value > target;
    case 'GTE':
      return value >= target;
    case 'LT':
      return value < target;
    case 'LTE':
      return value <= target;
  }
}

export const HomeScreen: React.FC = () => {
  const {
    allVisibleServers,
    favourites,
    toggleFavourite,
    isLoadingServers,
    serverLoadError,
    discoveryStage,
    lastUpdatedAt,
    refreshServers,
    openServerDetail,
    deleteServer,
    exportServerCsv,
    downloadServerCsv,
    downloadOvpnProfile,
    runState,
    updateBanner,
    dismissUpdateBanner,
    showToast,
  } = useVpnApp();

  const [searchOpen, setSearchOpen] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [sortProperty, setSortProperty] = useState<SortProperty>('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('DESC');
  const [filter, setFilter] = useState<ServerFilter>(DEFAULT_SERVER_FILTER);
  const [showFilter, setShowFilter] = useState(false);
  const [showSort, setShowSort] = useState(false);
  const [actionTarget, setActionTarget] = useState<VpnServer | null>(null);
  const [debugTarget, setDebugTarget] = useState<VpnServer | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<VpnServer | null>(null);
  const [batchProgress, setBatchProgress] = useState<{ running: boolean; done: number; total: number } | null>(null);

  const isFilterActive = useMemo(() => {
    return (
      !filter.showTcp ||
      !filter.showUdp ||
      !filter.showL2tp ||
      !filter.showSstp ||
      !filter.showSoftether ||
      filter.favouriteOnly ||
      filter.ping !== null ||
      filter.speed !== null ||
      filter.sessionCount !== null
    );
  }, [filter]);

  const activeServerKey = useMemo(() => {
    if (runState.kind === 'connected' || runState.kind === 'connecting') {
      return serverIdentity(runState.server);
    }
    return null;
  }, [runState]);

  const displayedServers = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    let list = allVisibleServers.filter((s) => {
      // Protocol match
      const matchesProto =
        (filter.showTcp && (s.openVpnTcpPort > 0 || s.seTcpPort > 0)) ||
        (filter.showUdp && (s.openVpnUdpPort > 0 || s.seUdpSupported || s.seUdpPort > 0)) ||
        (filter.showL2tp && s.l2tpSupported) ||
        (filter.showSstp && s.sstpSupported) ||
        (filter.showSoftether && hasSoftEther(s));
      if (!matchesProto) return false;
      if (filter.favouriteOnly && !favourites.has(s.hostName)) return false;
      if (!matchNumeric(s.ping, filter.ping, filter.pingOperator)) return false;
      if (!matchNumeric(Math.round(s.speed / 1_000_000), filter.speed, filter.speedOperator)) return false;
      if (!matchNumeric(s.numVpnSessions, filter.sessionCount, filter.sessionOperator)) return false;
      if (q) {
        const hay = `${s.countryLong} ${s.countryShort} ${s.hostName} ${s.ip} ${s.operator}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortProperty) {
      const dir = sortOrder === 'ASC' ? 1 : -1;
      list = [...list].sort((a, b) => {
        switch (sortProperty) {
          case 'country':
            return a.countryLong.localeCompare(b.countryLong) * dir;
          case 'speed':
            return (a.speed - b.speed) * dir;
          case 'ping': {
            const pa = a.ping >= 0 ? a.ping : 99999;
            const pb = b.ping >= 0 ? b.ping : 99999;
            return (pa - pb) * dir;
          }
          case 'score':
            return (a.score - b.score) * dir;
          case 'uptime':
            return (a.uptime - b.uptime) * dir;
          case 'session':
            return (a.numVpnSessions - b.numVpnSessions) * dir;
          default:
            return 0;
        }
      });
    } else {
      list = [...list].sort((a, b) => (b.qualityScore ?? 0) - (a.qualityScore ?? 0) || b.score - a.score);
    }

    // Favourites float to top (preserving sort order within each group)
    const favs = list.filter((s) => favourites.has(s.hostName));
    const rest = list.filter((s) => !favourites.has(s.hostName));
    list = [...favs, ...rest];

    // Pin active connected/connecting server to index 0
    if (activeServerKey) {
      const idx = list.findIndex((s) => serverIdentity(s) === activeServerKey);
      if (idx > 0) {
        const [pinned] = list.splice(idx, 1);
        list.unshift(pinned);
      }
    }

    return list;
  }, [allVisibleServers, favourites, filter, keyword, sortOrder, sortProperty, activeServerKey]);

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} copied`, 'success');
    } catch {
      showToast('Copy failed', 'error');
    }
  };

  const handleExportAllProfilesCheck = () => {
    const withProfiles = displayedServers.filter((s) => s.openVpnConfigDataBase64.length > 20);
    setBatchProgress({ running: true, done: 0, total: withProfiles.length });
    window.setTimeout(() => {
      setBatchProgress({ running: false, done: withProfiles.length, total: withProfiles.length });
      showToast(`${withProfiles.length} of ${displayedServers.length} servers have embedded .ovpn profiles.`);
    }, 650);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 sm:py-6">
      {/* Toolbar matching HomeScreen.kt */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--outline-subtle)]">
        {searchOpen ? (
          <div className="flex-1 flex items-center gap-2 bg-[var(--surface)] border border-[var(--outline)] rounded-xl px-3 h-10">
            <Search className="w-4 h-4 text-[var(--on-surface-variant)] shrink-0" />
            <input
              type="text"
              autoFocus
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Search country, hostname, IP, or operator…"
              className="flex-1 bg-transparent text-sm text-[var(--on-surface)] placeholder:text-[var(--on-surface-variant)]/70 outline-none"
            />
            <button
              type="button"
              onClick={() => {
                setKeyword('');
                setSearchOpen(false);
              }}
              aria-label="Close search"
              className="p-1 text-[var(--on-surface-variant)] hover:text-[var(--on-surface)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="min-w-0">
            <h1 className="font-display text-lg font-bold tracking-tight text-[var(--on-surface)]">
              Servers
            </h1>
            <p className="text-xs text-[var(--on-surface-variant)] mt-0.5 truncate">
              {isLoadingServers && discoveryStage
                ? discoveryStage
                : formatLastUpdated(lastUpdatedAt)}
            </p>
          </div>
        )}

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={isLoadingServers}
            onClick={() => void refreshServers(true)}
            title="Refresh server list"
            aria-label="Refresh server list"
            className="p-2.5 rounded-xl text-[var(--on-surface-variant)] hover:text-[var(--on-surface)] hover:bg-[var(--surface-variant)] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4.5 h-4.5 ${isLoadingServers ? 'animate-spin' : ''}`} />
          </button>
          {!searchOpen && (
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              title="Search servers"
              aria-label="Search servers"
              className="p-2.5 rounded-xl text-[var(--on-surface-variant)] hover:text-[var(--on-surface)] hover:bg-[var(--surface-variant)] transition-colors cursor-pointer"
            >
              <Search className="w-4.5 h-4.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowSort(true)}
            title="Sort servers"
            aria-label="Sort servers"
            className={`p-2.5 rounded-xl hover:bg-[var(--surface-variant)] transition-colors cursor-pointer ${
              sortProperty ? 'text-[var(--primary)]' : 'text-[var(--on-surface-variant)]'
            }`}
          >
            <ArrowUpDown className="w-4.5 h-4.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowFilter(true)}
            title="Filter servers"
            aria-label="Filter servers"
            className={`p-2.5 rounded-xl hover:bg-[var(--surface-variant)] transition-colors cursor-pointer ${
              isFilterActive ? 'text-[var(--primary)]' : 'text-[var(--on-surface-variant)]'
            }`}
          >
            <Filter className="w-4.5 h-4.5" />
          </button>
        </div>
      </div>

      {/* Update available banner */}
      {updateBanner && (
        <div className="mt-4 rounded-2xl bg-[var(--primary-container)] text-[var(--on-primary-container)] p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold">Update available: v{updateBanner.versionName}</p>
            <p className="text-xs opacity-85 mt-0.5 truncate">{updateBanner.notes}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={updateBanner.releasePageUrl}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1.5 rounded-lg bg-[var(--primary)] text-[var(--on-primary)] text-xs font-semibold"
            >
              View
            </a>
            <button
              type="button"
              onClick={dismissUpdateBanner}
              className="p-1 rounded-lg hover:bg-black/10 cursor-pointer"
              aria-label="Dismiss update banner"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Meta strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs text-[var(--on-surface-variant)]">
        <div className="flex items-center gap-2 font-mono tabular-nums">
          <span>{formatNumber(displayedServers.length)} servers</span>
          {isFilterActive && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[var(--primary)] font-medium">
                Filtered from {formatNumber(allVisibleServers.length)}
              </span>
            </>
          )}
          {batchProgress && !batchProgress.running && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                {batchProgress.done}/{batchProgress.total} .ovpn ready
              </span>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={handleExportAllProfilesCheck}
          className="text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer"
        >
          Check OpenVPN profiles
        </button>
      </div>

      {/* Loading / Error / Empty / List */}
      {isLoadingServers && allVisibleServers.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-32 rounded-2xl bg-[var(--surface)] border border-[var(--outline-subtle)] animate-pulse"
            />
          ))}
        </div>
      ) : serverLoadError && allVisibleServers.length === 0 ? (
        <div className="rounded-2xl bg-[var(--surface)] border border-[var(--outline-subtle)] p-10 text-center mt-4">
          <p className="text-sm font-medium text-[var(--error)]">
            Unable to load server list: {serverLoadError}
          </p>
          <button
            type="button"
            onClick={() => void refreshServers(true)}
            className="mt-4 px-4 py-2 rounded-xl bg-[var(--primary)] text-[var(--on-primary)] text-sm font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : displayedServers.length === 0 ? (
        <div className="rounded-2xl bg-[var(--surface)] border border-[var(--outline-subtle)] p-10 text-center mt-4">
          <p className="text-sm text-[var(--on-surface-variant)]">
            {keyword
              ? `No servers match "${keyword}".`
              : isFilterActive
                ? 'No servers match your active filter.'
                : 'No servers available.'}
          </p>
          <div className="mt-4 flex items-center justify-center gap-3">
            {isFilterActive && (
              <button
                type="button"
                onClick={() => setFilter(DEFAULT_SERVER_FILTER)}
                className="px-4 py-2 rounded-xl border border-[var(--outline)] text-sm font-semibold text-[var(--on-surface)] cursor-pointer"
              >
                Reset filter
              </button>
            )}
            <button
              type="button"
              onClick={() => void refreshServers(true)}
              className="px-4 py-2 rounded-xl bg-[var(--primary)] text-[var(--on-primary)] text-sm font-semibold cursor-pointer"
            >
              Refresh servers
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pb-10">
          {displayedServers.map((s) => {
            const key = serverIdentity(s);
            const highlight =
              activeServerKey === key
                ? runState.kind === 'connected'
                  ? 'connected'
                  : 'connecting'
                : null;
            return (
              <ServerCard
                key={key}
                server={s}
                favourite={favourites.has(s.hostName)}
                pinned={activeServerKey === key}
                highlight={highlight}
                onSelect={() => openServerDetail(s)}
                onToggleFavourite={() => toggleFavourite(s.hostName)}
                onMoreActions={() => setActionTarget(s)}
                onDownloadOvpn={() => downloadOvpnProfile(s)}
              />
            );
          })}
        </div>
      )}

      {/* Scroll to top button */}
      {displayedServers.length > 10 && (
        <div className="flex justify-center pb-6">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--surface)] border border-[var(--outline-subtle)] text-xs font-semibold text-[var(--on-surface-variant)] hover:text-[var(--on-surface)] cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5" />
            Back to top
          </button>
        </div>
      )}

      {/* Filter Modal */}
      <FilterModal
        open={showFilter}
        initial={filter}
        onClose={() => setShowFilter(false)}
        onApply={(next) => {
          setFilter(next);
          setShowFilter(false);
        }}
        onReset={() => {
          setFilter(DEFAULT_SERVER_FILTER);
          setShowFilter(false);
        }}
      />

      {/* Sort Modal */}
      <SortModal
        open={showSort}
        initialProperty={sortProperty}
        initialOrder={sortOrder}
        onClose={() => setShowSort(false)}
        onApply={(prop, ord) => {
          setSortProperty(prop);
          setSortOrder(ord);
          setShowSort(false);
        }}
      />

      {/* Server Actions Sheet (matching CopySheet) */}
      <ModalSheet
        open={Boolean(actionTarget)}
        onClose={() => setActionTarget(null)}
        title="Server Actions"
      >
        {actionTarget && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <FlagBadge countryCode={actionTarget.countryShort} size="lg" />
              <div className="min-w-0">
                <p className="font-display font-bold text-base truncate">
                  {actionTarget.hostName}
                </p>
                <p className="text-xs font-mono text-[var(--on-surface-variant)]">
                  {actionTarget.ip} · {actionTarget.countryLong}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  void handleCopy(actionTarget.ip, 'IP address');
                  setActionTarget(null);
                }}
                className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-[var(--outline)] text-sm font-medium hover:bg-[var(--surface-variant)] cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                Copy IP
              </button>
              <button
                type="button"
                onClick={() => {
                  void handleCopy(actionTarget.hostName, 'Hostname');
                  setActionTarget(null);
                }}
                className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-[var(--outline)] text-sm font-medium hover:bg-[var(--surface-variant)] cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                Copy hostname
              </button>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  downloadServerCsv(actionTarget);
                  setActionTarget(null);
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-[var(--primary)] text-[var(--on-primary)] text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Export server CSV file
              </button>
              <button
                type="button"
                onClick={() => {
                  void handleCopy(exportServerCsv(actionTarget), 'Server CSV');
                  setActionTarget(null);
                }}
                className="w-full py-2.5 px-4 rounded-xl border border-[var(--outline)] text-sm font-medium hover:bg-[var(--surface-variant)] cursor-pointer"
              >
                Copy server CSV row
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setDebugTarget(actionTarget);
                setActionTarget(null);
              }}
              className="w-full py-2 text-sm font-medium text-[var(--primary)] hover:underline flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              Collector debug source
            </button>

            <button
              type="button"
              onClick={() => {
                setDeleteTarget(actionTarget);
                setActionTarget(null);
              }}
              className="w-full py-2.5 px-4 rounded-xl border border-[var(--error)]/50 text-[var(--error)] text-sm font-semibold hover:bg-[var(--error-container)]/30 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              Delete server
            </button>
          </div>
        )}
      </ModalSheet>

      {/* Debug Info Modal */}
      <ModalSheet
        open={Boolean(debugTarget)}
        onClose={() => setDebugTarget(null)}
        title={debugTarget ? `Debug: ${debugTarget.hostName}` : 'Collector Debug'}
        maxWidthClass="max-w-2xl"
      >
        {debugTarget && (
          <div className="space-y-3">
            <pre className="p-3 rounded-xl bg-[var(--bg)] border border-[var(--outline-subtle)] text-xs font-mono overflow-x-auto max-h-96">
              {JSON.stringify(
                {
                  ...debugTarget,
                  openVpnConfigDataBase64: debugTarget.openVpnConfigDataBase64
                    ? `<base64 length=${debugTarget.openVpnConfigDataBase64.length}>`
                    : '',
                },
                null,
                2,
              )}
            </pre>
            <button
              type="button"
              onClick={() =>
                void handleCopy(
                  JSON.stringify(debugTarget, null, 2),
                  'Debug JSON',
                )
              }
              className="px-4 py-2 rounded-xl bg-[var(--primary)] text-[var(--on-primary)] text-xs font-semibold cursor-pointer"
            >
              Copy JSON
            </button>
          </div>
        )}
      </ModalSheet>

      {/* Delete Confirmation */}
      <ModalSheet
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Server"
      >
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-sm text-[var(--on-surface-variant)]">
              Permanently remove <strong className="text-[var(--on-surface)]">{deleteTarget.hostName}</strong> ({deleteTarget.ip}) from the server list?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-[var(--outline)] text-sm font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteServer(deleteTarget);
                  setDeleteTarget(null);
                }}
                className="px-4 py-2 rounded-xl bg-[var(--error)] text-white text-sm font-semibold cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        )}
      </ModalSheet>
    </div>
  );
};

const FilterModal: React.FC<{
  open: boolean;
  initial: ServerFilter;
  onClose: () => void;
  onApply: (next: ServerFilter) => void;
  onReset: () => void;
}> = ({ open, initial, onClose, onApply, onReset }) => {
  const [draft, setDraft] = useState<ServerFilter>(initial);
  const { showToast } = useVpnApp();

  React.useEffect(() => {
    if (open) setDraft(initial);
  }, [open, initial]);

  const handleApply = () => {
    if (!draft.showTcp && !draft.showUdp && !draft.showL2tp && !draft.showSstp && !draft.showSoftether) {
      showToast('Select at least one protocol.', 'error');
      return;
    }
    onApply(draft);
  };

  return (
    <ModalSheet open={open} onClose={onClose} title="Filter Servers">
      <div className="space-y-5">
        <div>
          <p className="text-xs font-medium text-[var(--on-surface-variant)] mb-2.5">
            Show servers supporting any selected protocol:
          </p>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['showTcp', 'TCP'],
                ['showUdp', 'UDP'],
                ['showSoftether', 'SoftEther'],
                ['showSstp', 'MS-SSTP'],
                ['showL2tp', 'L2TP/IPsec'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setDraft((d) => ({ ...d, [key]: !d[key] }))}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  draft[key]
                    ? 'bg-[var(--primary)] text-[var(--on-primary)] border-[var(--primary)]'
                    : 'bg-transparent text-[var(--on-surface-variant)] border-[var(--outline)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-[var(--outline-subtle)]">
          <span className="text-sm font-medium">Favourites only</span>
          <ToggleSwitch
            checked={draft.favouriteOnly}
            onChange={(next) => setDraft((d) => ({ ...d, favouriteOnly: next }))}
            label="Favourites only"
          />
        </div>

        <div className="space-y-3 pt-2 border-t border-[var(--outline-subtle)]">
          <NumericFilter
            label="Ping (ms)"
            value={draft.ping}
            operator={draft.pingOperator}
            onValue={(v) => setDraft((d) => ({ ...d, ping: v }))}
            onOperator={(op) => setDraft((d) => ({ ...d, pingOperator: op }))}
          />
          <NumericFilter
            label="Speed (Mbps)"
            value={draft.speed}
            operator={draft.speedOperator}
            onValue={(v) => setDraft((d) => ({ ...d, speed: v }))}
            onOperator={(op) => setDraft((d) => ({ ...d, speedOperator: op }))}
          />
          <NumericFilter
            label="Active sessions"
            value={draft.sessionCount}
            operator={draft.sessionOperator}
            onValue={(v) => setDraft((d) => ({ ...d, sessionCount: v }))}
            onOperator={(op) => setDraft((d) => ({ ...d, sessionOperator: op }))}
          />
        </div>

        <div className="flex gap-2.5 pt-2">
          <button
            type="button"
            onClick={onReset}
            className="flex-1 py-2.5 rounded-xl border border-[var(--outline)] text-sm font-semibold cursor-pointer"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="flex-1 py-2.5 rounded-xl bg-[var(--primary)] text-[var(--on-primary)] text-sm font-semibold cursor-pointer"
          >
            Apply
          </button>
        </div>
      </div>
    </ModalSheet>
  );
};

const NumericFilter: React.FC<{
  label: string;
  value: number | null;
  operator: NumberFilterOperator;
  onValue: (v: number | null) => void;
  onOperator: (op: NumberFilterOperator) => void;
}> = ({ label, value, operator, onValue, onOperator }) => (
  <div className="flex items-center gap-2">
    <span className="text-sm w-32 shrink-0">{label}</span>
    <select
      value={operator}
      onChange={(e) => onOperator(e.target.value as NumberFilterOperator)}
      className="h-9 px-2.5 rounded-lg bg-[var(--bg)] border border-[var(--outline)] text-sm"
    >
      {OPERATORS.map((op) => (
        <option key={op.id} value={op.id}>
          {op.label}
        </option>
      ))}
    </select>
    <input
      type="number"
      min={0}
      value={value ?? ''}
      onChange={(e) => {
        const raw = e.target.value.trim();
        onValue(raw === '' ? null : Number.parseInt(raw, 10));
      }}
      placeholder="Any"
      className="flex-1 h-9 px-3 rounded-lg bg-[var(--bg)] border border-[var(--outline)] text-sm font-mono tabular-nums"
    />
  </div>
);

const SortModal: React.FC<{
  open: boolean;
  initialProperty: SortProperty;
  initialOrder: SortOrder;
  onClose: () => void;
  onApply: (prop: SortProperty, ord: SortOrder) => void;
}> = ({ open, initialProperty, initialOrder, onClose, onApply }) => {
  const [prop, setProp] = useState<SortProperty>(initialProperty);
  const [order, setOrder] = useState<SortOrder>(initialOrder);

  React.useEffect(() => {
    if (open) {
      setProp(initialProperty);
      setOrder(initialOrder);
    }
  }, [open, initialProperty, initialOrder]);

  const options: { value: SortProperty; label: string }[] = [
    { value: '', label: 'Default (Quality)' },
    { value: 'country', label: 'Country' },
    { value: 'speed', label: 'Speed' },
    { value: 'ping', label: 'Ping' },
    { value: 'score', label: 'Score' },
    { value: 'uptime', label: 'Uptime' },
    { value: 'session', label: 'Sessions' },
  ];

  return (
    <ModalSheet open={open} onClose={onClose} title="Sort Servers">
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {options.map((opt) => (
            <button
              key={opt.value || 'default'}
              type="button"
              onClick={() => setProp(opt.value)}
              className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                prop === opt.value
                  ? 'bg-[var(--primary)] text-[var(--on-primary)] border-[var(--primary)]'
                  : 'border-[var(--outline)] text-[var(--on-surface-variant)] hover:bg-[var(--surface-variant)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="pt-2 border-t border-[var(--outline-subtle)]">
          <p className="text-xs font-medium text-[var(--on-surface-variant)] mb-2">Direction</p>
          <div className="grid grid-cols-2 gap-2">
            {(['ASC', 'DESC'] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                disabled={!prop}
                onClick={() => setOrder(dir)}
                className={`py-2 rounded-xl text-xs font-semibold border transition-colors disabled:opacity-40 cursor-pointer ${
                  order === dir && prop
                    ? 'bg-[var(--secondary-container)] text-[var(--on-secondary-container)] border-[var(--secondary)]'
                    : 'border-[var(--outline)] text-[var(--on-surface-variant)]'
                }`}
              >
                {dir === 'ASC' ? 'Ascending' : 'Descending'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => {
              setProp('');
              setOrder('DESC');
            }}
            className="flex-1 py-2.5 rounded-xl border border-[var(--outline)] text-sm font-semibold cursor-pointer"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={() => onApply(prop, order)}
            className="flex-1 py-2.5 rounded-xl bg-[var(--primary)] text-[var(--on-primary)] text-sm font-semibold cursor-pointer"
          >
            Apply
          </button>
        </div>
      </div>
    </ModalSheet>
  );
};
