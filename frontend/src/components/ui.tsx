import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { RiskLevel } from '../types';
import { cn } from '../utils/cn';
import { FROM_APP } from '../utils/useBack';

// ---- Risk badge (left-border style, no pill) ----
export function RiskIndicator({ level, label }: { level: RiskLevel; label?: boolean }) {
  const dotColor: Record<RiskLevel, string> = {
    low: 'bg-risk-low',
    medium: 'bg-risk-medium',
    high: 'bg-risk-high',
  };
  const textColor: Record<RiskLevel, string> = {
    low: 'text-risk-low',
    medium: 'text-risk-medium',
    high: 'text-risk-high',
  };
  const text: Record<RiskLevel, string> = { low: 'Low', medium: 'Medium', high: 'High' };
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn('inline-block w-[7px] h-[7px] rounded-full shrink-0', dotColor[level])} />
      {label !== false && (
        <span className={cn('text-xs font-medium', textColor[level])}>
          {text[level]}
        </span>
      )}
    </span>
  );
}

// ---- Inline risk dot only (for tables) ----
export function RiskDot({ level }: { level: RiskLevel }) {
  return <RiskIndicator level={level} label={false} />;
}

// ---- Primary button ----
export function Btn({ children, onClick, variant = 'primary', size = 'md', disabled, type = 'button', className, title }: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
  disabled?: boolean;
  type?: 'button' | 'submit';
  className?: string;
  title?: string;
}) {
  const base = 'inline-flex items-center justify-center gap-1.5 rounded-[3px] font-medium transition-colors leading-normal whitespace-nowrap border cursor-pointer disabled:cursor-not-allowed disabled:opacity-55 font-inherit';
  const sizeClass = size === 'sm' ? 'text-xs px-2.5 py-1' : 'text-[13px] px-3.5 py-1.5';
  const variantClass = {
    primary: 'bg-accent text-accent-fg border-accent hover:bg-accent-hover',
    secondary: 'bg-transparent text-fg border-border hover:bg-surface-muted',
    ghost: 'bg-transparent text-fg-muted border-transparent hover:text-fg hover:bg-surface-muted',
    danger: 'bg-transparent text-risk-high border-risk-high hover:bg-risk-high/10',
  }[variant];

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={cn(base, sizeClass, variantClass, className)}
    >
      {children}
    </button>
  );
}

// ---- Input ----
export function Input({ label, value, onChange, type = 'text', placeholder, required, name, className }: {
  label?: string; value?: string; onChange?: (v: string) => void;
  type?: string; placeholder?: string; required?: boolean; name?: string; className?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      {label && (
        <label className="text-xs font-medium text-fg-muted">
          {label}{required && <span className="text-risk-high ml-0.5">*</span>}
        </label>
      )}
      <input
        name={name}
        type={type}
        value={value}
        onChange={e => onChange?.(e.target.value)}
        placeholder={placeholder}
        required={required}
        className={cn(
          'w-full px-2.5 py-1.5 border border-border rounded-[3px] bg-surface text-fg text-[13px] outline-none font-inherit focus:border-accent transition-colors',
          className
        )}
      />
    </div>
  );
}

// ---- Select ----
export function Select({ label, value, onChange, options, required, className }: {
  label?: string; value?: string; onChange?: (v: string) => void;
  options: { value: string; label: string }[]; required?: boolean; className?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      {label && (
        <label className="text-xs font-medium text-fg-muted">
          {label}{required && <span className="text-risk-high ml-0.5">*</span>}
        </label>
      )}
      <select
        value={value}
        onChange={e => onChange?.(e.target.value)}
        required={required}
        className={cn(
          'w-full px-2.5 py-1.5 border border-border rounded-[3px] bg-surface text-fg text-[13px] outline-none font-inherit focus:border-accent transition-colors',
          className
        )}
      >
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

// ---- Page header ----
export function PageHeader({ title, description, actions, className }: {
  title: string; description?: string; actions?: React.ReactNode; className?: string;
}) {
  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-3 mb-6', className)}>
      <div>
        <h1 className={cn('text-lg font-semibold text-fg', description && 'mb-0.5')}>{title}</h1>
        {description && <p className="text-fg-muted text-[13px]">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

// ---- Section divider ----
export function Divider({ label, className }: { label?: string; className?: string }) {
  if (label) {
    return (
      <div className={cn('flex items-center gap-3 my-5 mb-3', className)}>
        <span className="text-[11px] font-semibold text-fg-muted uppercase tracking-wider whitespace-nowrap">{label}</span>
        <div className="flex-1 h-px bg-border" />
      </div>
    );
  }
  return <div className={cn('h-px bg-border my-4', className)} />;
}

// ---- Badge ----
export function Badge({ label, className }: { label: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-block text-[11px] font-medium px-1.5 py-0.5 rounded-[2px] border border-border text-fg-muted bg-transparent',
        className
      )}
    >
      {label}
    </span>
  );
}

// ---- Empty state ----
export function EmptyState({ title, description, className }: { title: string; description?: string; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center p-12 text-fg-muted text-center border border-dashed border-border rounded', className)}>
      <div className="text-3xl mb-3 opacity-50">—</div>
      <div className="font-medium mb-1 text-fg">{title}</div>
      {description && <div className="text-xs">{description}</div>}
    </div>
  );
}

// ---- Stat row (for admin overview) ----
export function StatRow({ label, value, sub, className }: { label: string; value: string | number; sub?: string; className?: string }) {
  return (
    <div className={cn('flex items-baseline justify-between py-3 border-b border-border', className)}>
      <span className="text-fg-muted text-[13px]">{label}</span>
      <div className="flex items-baseline gap-2">
        {sub && <span className="text-xs text-fg-subtle">{sub}</span>}
        <span className="text-[22px] font-semibold text-fg">{value}</span>
      </div>
    </div>
  );
}

// ---- Tab bar ----
export function Tabs({ tabs, active, onChange, className }: {
  tabs: string[]; active: string; onChange: (t: string) => void; className?: string;
}) {
  return (
    <div className={cn('flex flex-wrap border-b border-border mb-5 gap-0', className)}>
      {tabs.map(tab => (
        <button
          key={tab}
          onClick={() => onChange(tab)}
          className={cn(
            'px-4 py-2 border-b-2 bg-transparent text-[13px] cursor-pointer -mb-px font-inherit transition-colors whitespace-nowrap',
            active === tab
              ? 'border-accent text-accent font-medium'
              : 'border-transparent text-fg-muted font-normal hover:text-fg'
          )}
        >
          {tab}
        </button>
      ))}
    </div>
  );
}

// ---- Table ----
export function Table({ headers, children, className }: { headers: (string | React.ReactNode)[]; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('overflow-x-auto', className)}>
      <table className="w-full border-collapse">
        <thead>
          <tr>
            {headers.map((h, i) => (
              <th
                key={i}
                className="px-3 py-2 text-left text-[11px] font-semibold text-fg-muted uppercase tracking-wider border-b border-border whitespace-nowrap bg-surface"
              >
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

export function TR({ children, riskLevel, onClick, className }: {
  children: React.ReactNode; riskLevel?: RiskLevel; onClick?: (event: React.MouseEvent<HTMLTableRowElement>) => void;
  className?: string;
}) {
  const riskBorder: Record<RiskLevel, string> = {
    low: 'border-l-risk-low',
    medium: 'border-l-risk-medium',
    high: 'border-l-risk-high',
  };

  return (
    <tr
      onClick={onClick}
      className={cn(
        'border-b border-border transition-colors hover:bg-row-hover',
        riskLevel ? cn('border-l-[3px]', riskBorder[riskLevel]) : 'border-l-[3px] border-l-transparent',
        onClick && 'cursor-pointer',
        className
      )}
    >
      {children}
    </tr>
  );
}

/**
 * A table row that opens a page. The whole row is clickable with the mouse; keyboard and screen reader users get
 * the real link that the row must put in its first cell with {@link CellLink}.
 */
export function LinkRow({ to, children, riskLevel, className }: {
  to: string; children: React.ReactNode; riskLevel?: RiskLevel; className?: string;
}) {
  const navigate = useNavigate();
  const open = (event: React.MouseEvent<HTMLTableRowElement>) => {
    // The link handles its own clicks (also Ctrl/Cmd+click for a new tab); selecting text is not a click
    if ((event.target as HTMLElement).closest('a, button, input, select, textarea')) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || window.getSelection()?.toString()) return;
    navigate(to, { state: FROM_APP });
  };
  return <TR riskLevel={riskLevel} onClick={open} className={className}>{children}</TR>;
}

export function CellLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <Link
      to={to}
      state={FROM_APP}
      className="font-medium text-fg no-underline hover:underline rounded-[2px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      {children}
    </Link>
  );
}

export function TD({ children, muted, right, mono, className }: {
  children: React.ReactNode; muted?: boolean; right?: boolean; mono?: boolean; className?: string;
}) {
  return (
    <td
      className={cn(
        'px-3 py-2.5',
        muted && 'text-fg-muted',
        right && 'text-right',
        mono && 'font-mono text-xs',
        className
      )}
    >
      {children}
    </td>
  );
}

// ---- Score pill (for gradebook) ----
export function ScorePill({ score, max }: { score: number | null; max: number }) {
  if (score === null) {
    return <span className="text-fg-subtle text-xs">—</span>;
  }
  const pct = (score / max) * 100;
  const colorClass = pct >= 70 ? 'text-risk-low' : pct >= 55 ? 'text-risk-medium' : 'text-risk-high';
  return <span className={cn('font-medium text-[13px]', colorClass)}>{score}</span>;
}

// ---- Attendance status badge ----
export function AttBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; colorClass: string }> = {
    present: { label: 'Present', colorClass: 'text-risk-low' },
    absent: { label: 'Absent', colorClass: 'text-risk-high' },
    excused: { label: 'Excused', colorClass: 'text-risk-medium' },
    late: { label: 'Late', colorClass: 'text-risk-medium' },
  };
  const s = map[status] || { label: status, colorClass: 'text-fg-muted' };
  return <span className={cn('font-medium text-xs', s.colorClass)}>{s.label}</span>;
}
