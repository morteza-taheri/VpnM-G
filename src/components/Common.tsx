import React from 'react';
import { countryCodeToEmoji } from '../lib/format';

export const FlagBadge: React.FC<{
  countryCode?: string | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ countryCode, size = 'md', className = '' }) => {
  const sizeClasses =
    size === 'sm'
      ? 'w-7 h-7 text-base rounded-md'
      : size === 'lg'
        ? 'w-11 h-11 text-2xl rounded-xl'
        : 'w-9 h-9 text-xl rounded-lg';

  return (
    <div
      className={`inline-flex items-center justify-center shrink-0 bg-[var(--surface-variant)] border border-[var(--outline-subtle)] select-none ${sizeClasses} ${className}`}
      aria-hidden="true"
    >
      <span>{countryCodeToEmoji(countryCode)}</span>
    </div>
  );
};

export const ProtocolLabel: React.FC<{ label: string }> = ({ label }) => (
  <span className="inline-flex items-center text-[11px] font-semibold tracking-tight text-[var(--on-surface-variant)] bg-[var(--surface-variant)] px-2 py-0.5 rounded-md whitespace-nowrap">
    {label}
  </span>
);

export const ModalSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}> = ({ open, onClose, title, children, maxWidthClass = 'max-w-lg' }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`w-full ${maxWidthClass} max-h-[88vh] flex flex-col bg-[var(--surface)] text-[var(--on-surface)] rounded-t-2xl sm:rounded-2xl border border-[var(--outline-subtle)] shadow-xl overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--outline-subtle)] shrink-0">
          <h2 className="font-display text-lg font-semibold tracking-tight">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-sm font-medium text-[var(--on-surface-variant)] hover:text-[var(--on-surface)] px-2 py-1 rounded-lg hover:bg-[var(--surface-variant)] transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
};

export const ToggleSwitch: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  disabled?: boolean;
}> = ({ checked, onChange, label, disabled = false }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] ${
      disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
    } ${checked ? 'bg-[var(--primary)]' : 'bg-[var(--outline)]'}`}
  >
    <span
      className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-sm transition-transform duration-150 ${
        checked ? 'translate-x-5.5 rtl:-translate-x-5.5' : 'translate-x-1 rtl:-translate-x-1'
      }`}
    />
  </button>
);

export const SettingsCard: React.FC<{
  title: string;
  description?: string;
  children: React.ReactNode;
}> = ({ title, description, children }) => (
  <section className="bg-[var(--surface)] border border-[var(--outline-subtle)] rounded-2xl overflow-hidden">
    <div className="px-5 pt-4 pb-2">
      <h3 className="font-display text-sm font-semibold text-[var(--primary)] tracking-tight">
        {title}
      </h3>
      {description && (
        <p className="text-xs text-[var(--on-surface-variant)] mt-0.5">{description}</p>
      )}
    </div>
    <div className="divide-y divide-[var(--outline-subtle)]">{children}</div>
  </section>
);
