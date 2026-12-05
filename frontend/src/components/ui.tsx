import React from 'react';
import { useNavigate } from 'react-router-dom';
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

export function Btn({ children, onClick, variant = 'primary', size = 'md', disabled, type = 'button', className, title, id }: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: ButtonVariant;
  size?: 'sm' | 'md';
  disabled?: boolean;
  type?: 'button' | 'submit';
  className?: string;
  title?: string;
  id?: string;
}) {
  return (
    <button id={id} type={type} onClick={onClick} disabled={disabled} title={title} className={buttonClass(variant, size, className)}>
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

/** A labelled divider inside forms and settings. */
export function Divider({ label, className }: { label?: string; className?: string }) {
  if (label) {
    return (
      <div className={cn('mt-14 first:mt-0 mb-1 pb-2.5 border-b-2 border-rule', className)}>
        <h2 className="m-0 font-display text-2xl font-semibold tracking-[-0.01em] text-fg">{label}</h2>
      </div>
    );
  }
  return <div className={cn('h-px bg-line my-5', className)} />;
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
            // The underline grows from the middle of the tab that becomes active
            'relative pb-2.5 -mb-[2px] border-0 bg-transparent text-[15px] cursor-pointer font-inherit whitespace-nowrap transition-colors',
            'after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-accent after:transition-transform after:duration-300 after:ease-[var(--ease-out)] motion-reduce:after:transition-none',
            active === tab ? 'text-fg font-semibold after:scale-x-100' : 'text-fg-2 hover:text-fg after:scale-x-0'
          )}
        >
          {tab}
          {counts?.[tab] ? <span className="ml-1.5 font-mono text-xs text-fg-3">{counts[tab]}</span> : null}
        </button>
      ))}
    </div>
  );
}

/**
 * A table row that opens a page. The whole row is clickable with the mouse; keyboard and screen reader users get
 * the real link that the row must put in its first cell.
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
  return <tr onClick={open} className={cn('border-b border-line cursor-pointer transition-colors hover:bg-soft', className)}>{children}</tr>;
}

