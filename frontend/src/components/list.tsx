import { useEffect, useId, useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import type { Page } from '../types';
import { cn } from '../utils/cn';

const SEARCH_DELAY_MS = 300;

/** A search box that reports its text once typing pauses. */
export function SearchInput({ value, onChange, placeholder, label, className }: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  /** Read by screen readers; the placeholder is not a label. */
  label: string;
  className?: string;
}) {
  const id = useId();
  const [text, setText] = useState(value);
  // A new value from outside (Back, a cleared filter) replaces what is typed
  const [outside, setOutside] = useState(value);
  if (outside !== value) {
    setOutside(value);
    setText(value);
  }

  useEffect(() => {
    if (text.trim() === value) return;
    const timer = window.setTimeout(() => onChange(text.trim()), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [text, value, onChange]);

  return (
    <div className={cn('relative w-full sm:w-64', className)}>
      <label htmlFor={id} className="sr-only">{label}</label>
      <Search size={14} aria-hidden className="absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-muted" />
      <input
        id={id}
        type="search"
        value={text}
        onChange={e => setText(e.target.value)}
        placeholder={placeholder}
        className="w-full pl-8 pr-3 py-1.5 text-xs border border-border rounded-[3px] bg-surface text-fg font-inherit outline-none focus:border-accent"
      />
    </div>
  );
}

/** "21-40 of 57" with Previous and Next; nothing when everything fits on one page. */
export function Pagination({ page, onPage, noun = 'rows' }: {
  page: Page<unknown>['page'];
  onPage: (page: number) => void;
  noun?: string;
}) {
  // Past the end, usePageInRange is already moving back
  if (page.totalPages <= 1 || page.number >= page.totalPages) return null;
  const first = page.number * page.size + 1;
  const last = Math.min(page.totalElements, first + page.size - 1);
  const button = 'inline-flex items-center gap-1 px-2.5 py-1 border border-border rounded-[3px] bg-surface text-xs text-fg cursor-pointer font-inherit hover:bg-surface-muted disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-accent';

  return (
    <nav className="flex items-center justify-between gap-3 mt-3 text-xs text-fg-muted" aria-label="Pages">
      <span>{first}-{last} of {page.totalElements} {noun}</span>
      <div className="flex gap-1.5">
        <button type="button" className={button} onClick={() => onPage(page.number - 1)} disabled={page.number === 0}>
          <ChevronLeft size={13} aria-hidden /> Previous
        </button>
        <button type="button" className={button} onClick={() => onPage(page.number + 1)} disabled={page.number >= page.totalPages - 1}>
          Next <ChevronRight size={13} aria-hidden />
        </button>
      </div>
    </nav>
  );
}
