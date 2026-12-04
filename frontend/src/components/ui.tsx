import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { RiskLevel } from '../types';
import { cn } from '../utils/cn';
import { buttonClass, type ButtonVariant } from '../utils/buttonClass';
import { FROM_APP } from '../utils/useBack';

const LEVEL_TEXT: Record<RiskLevel, string> = { low: 'Low', medium: 'Medium', high: 'High' };
const LEVEL_COLOR: Record<RiskLevel, string> = { low: 'text-risk-low', medium: 'text-risk-medium', high: 'text-risk-high' };
const LEVEL_FILL: Record<RiskLevel, string> = { low: 'bg-risk-low', medium: 'bg-risk-medium', high: 'bg-risk-high' };
// Each level has its own shape, so the level never depends on color alone
const LEVEL_SHAPE: Record<RiskLevel, string> = {
  low: 'rounded-full',
  medium: 'rotate-45 scale-[0.82]',
  high: '[clip-path:polygon(50%_0,100%_100%,0_100%)]',
};

/** The mark of a risk level: circle (low), diamond (medium) or triangle (high). */
export function RiskShape({ level, className }: { level: RiskLevel; className?: string }) {
  return <span aria-hidden className={cn('inline-block w-[9px] h-[9px] shrink-0', LEVEL_FILL[level], LEVEL_SHAPE[level], className)} />;
}

/** A risk level as shape and word; `suffix` adds e.g. " risk". */
export function RiskIndicator({ level, label, suffix = '', className }: { level: RiskLevel; label?: boolean; suffix?: string; className?: string }) {
  if (label === false) {
    return (
      <span role="img" aria-label={`${LEVEL_TEXT[level]} risk`} title={`${LEVEL_TEXT[level]} risk`} className="inline-flex items-center">
        <RiskShape level={level} />
      </span>
    );
  }
  return (
    <span className={cn('inline-flex items-center gap-2 font-semibold text-sm', LEVEL_COLOR[level], className)}>
      <RiskShape level={level} />
      {LEVEL_TEXT[level]}{suffix}
    </span>
  );
}

/** Only the shape, for tight cells; the level is still named for screen readers and on hover. */
export function RiskDot({ level }: { level: RiskLevel }) {
  return <RiskIndicator level={level} label={false} />;
}

export function Btn({ children, onClick, variant = 'primary', size = 'md', disabled, type = 'button', className, title }: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: ButtonVariant;
  size?: 'sm' | 'md';
  disabled?: boolean;
  type?: 'button' | 'submit';
  className?: string;
  title?: string;
}) {
  return (
    <button type={type} onClick={onClick} disabled={disabled} title={title} className={buttonClass(variant, size, className)}>
      {children}
    </button>
  );
}

const FIELD = 'w-full h-10 px-3 border border-line rounded-[4px] bg-bg text-fg text-sm outline-none font-inherit focus:border-fg transition-colors placeholder:text-fg-3';

export function Input({ label, value, onChange, type = 'text', placeholder, required, name, autoComplete, className }: {
  label?: string; value?: string; onChange?: (v: string) => void;
  type?: string; placeholder?: string; required?: boolean; name?: string; autoComplete?: string; className?: string;
}) {
  const id = React.useId();
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={id} className="text-[13px] font-medium text-fg-2">
          {label}{required && <span className="text-risk-high ml-0.5">*</span>}
        </label>
      )}
      <input
        id={id}
        name={name}
        autoComplete={autoComplete}
        type={type}
        value={value}
        onChange={e => onChange?.(e.target.value)}
        placeholder={placeholder}
        required={required}
        className={cn(FIELD, className)}
      />
    </div>
  );
}

/** `ariaLabel` names a select that has no visible label. */
export function Select({ label, ariaLabel, value, onChange, options, required, className }: {
  label?: string; ariaLabel?: string; value?: string; onChange?: (v: string) => void;
  options: { value: string; label: string }[]; required?: boolean; className?: string;
}) {
  const id = React.useId();
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={id} className="text-[13px] font-medium text-fg-2">
          {label}{required && <span className="text-risk-high ml-0.5">*</span>}
        </label>
      )}
      <select
        id={id}
        aria-label={label ? undefined : ariaLabel}
        value={value}
        onChange={e => onChange?.(e.target.value)}
        required={required}
        className={cn(FIELD, 'pr-8', className)}
      >
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

/** The title of a page: a kicker, the title in display type, and actions on the right. */
export function PageHeader({ title, description, actions, kicker, className }: {
  title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; kicker?: React.ReactNode; className?: string;
}) {
  return (
    <div className={cn('flex flex-wrap items-end justify-between gap-4 mb-8', className)}>
      <div className="min-w-0">
        {kicker && <div className="text-xs font-medium uppercase tracking-[0.08em] text-fg-3 mb-2">{kicker}</div>}
        <h1 className="m-0 font-display font-semibold text-[30px] sm:text-[40px] leading-[1.05] tracking-[-0.03em] text-fg">{title}</h1>
        {description && <p className="m-0 mt-2 text-fg-2 text-[15px]">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** A labelled divider inside forms and settings. */
export function Divider({ label, className }: { label?: string; className?: string }) {
  if (label) {
    return (
      <div className={cn('mt-14 first:mt-0 mb-1 pb-2.5 border-b-2 border-rule', className)}>
        <h2 className="m-0 font-display text-2xl font-semibold tracking-[-0.02em] text-fg">{label}</h2>
      </div>
    );
  }
  return <div className={cn('h-px bg-line my-5', className)} />;
}

export function Badge({ label, className }: { label: string; className?: string }) {
  return (
    <span className={cn('inline-block text-[11px] font-semibold uppercase tracking-[0.06em] px-1.5 py-0.5 rounded-[2px] border border-line text-fg-2', className)}>
      {label}
    </span>
  );
}

/** Nothing to show: why, and what happens next. */
export function EmptyState({ title, description, action, className }: {
  title: string; description?: string; action?: React.ReactNode; className?: string;
}) {
  return (
    <div className={cn('py-8 border-b border-line fade-in', className)}>
      <p className="m-0 font-medium text-fg">{title}</p>
      {description && <p className="m-0 mt-1 text-sm text-fg-2 max-w-[560px]">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Text tabs on the rule; the active one is underlined in the accent. */
export function Tabs({ tabs, active, onChange, counts, className }: {
  tabs: string[]; active: string; onChange: (t: string) => void; counts?: Partial<Record<string, number>>; className?: string;
}) {
  return (
    <div role="tablist" className={cn('flex gap-6 overflow-x-auto border-b-2 border-rule mb-8', className)}>
      {tabs.map(tab => (
        <button
          key={tab}
          type="button"
          role="tab"
          aria-selected={active === tab}
          onClick={() => onChange(tab)}
          className={cn(
            'pb-2.5 -mb-[2px] border-0 border-b-2 bg-transparent text-[15px] cursor-pointer font-inherit whitespace-nowrap transition-colors',
            active === tab ? 'border-accent text-fg font-semibold' : 'border-transparent text-fg-2 hover:text-fg'
          )}
        >
          {tab}
          {counts?.[tab] ? <span className="ml-1.5 font-mono text-xs text-fg-3">{counts[tab]}</span> : null}
        </button>
      ))}
    </div>
  );
}

/** A ruled table; wide ones scroll inside themselves, never the page. */
export function Table({ headers, children, className }: { headers: (string | React.ReactNode)[]; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('overflow-x-auto', className)}>
      <table className="w-full border-collapse">
        <thead>
          <tr>
            {headers.map((h, i) => (
              <th key={i} className="py-3 pr-5 last:pr-0 text-left text-xs font-medium uppercase tracking-[0.07em] text-fg-3 border-b border-line whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function TR({ children, onClick, className }: {
  children: React.ReactNode;
  onClick?: (event: React.MouseEvent<HTMLTableRowElement>) => void;
  className?: string;
}) {
  return (
    <tr onClick={onClick} className={cn('border-b border-line transition-colors hover:bg-soft', onClick && 'cursor-pointer', className)}>
      {children}
    </tr>
  );
}

/**
 * A table row that opens a page. The whole row is clickable with the mouse; keyboard and screen reader users get
 * the real link that the row must put in its first cell with {@link CellLink}.
 */
export function LinkRow({ to, children, className }: {
  to: string; children: React.ReactNode; className?: string;
}) {
  const navigate = useNavigate();
  const open = (event: React.MouseEvent<HTMLTableRowElement>) => {
    // The link handles its own clicks (also Ctrl/Cmd+click for a new tab); selecting text is not a click
    if ((event.target as HTMLElement).closest('a, button, input, select, textarea')) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || window.getSelection()?.toString()) return;
    navigate(to, { state: FROM_APP });
  };
  return <TR onClick={open} className={className}>{children}</TR>;
}

export function CellLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <Link to={to} state={FROM_APP} className="font-medium text-fg no-underline hover:underline rounded-[2px]">
      {children}
    </Link>
  );
}

export function TD({ children, muted, right, mono, className }: {
  children: React.ReactNode; muted?: boolean; right?: boolean; mono?: boolean; className?: string;
}) {
  return (
    <td className={cn('py-3.5 pr-5 last:pr-0 align-middle', muted && 'text-fg-2', right && 'text-right', mono && 'font-mono text-xs', className)}>
      {children}
    </td>
  );
}
