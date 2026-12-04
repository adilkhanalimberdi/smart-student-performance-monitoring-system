import { useEffect, useEffectEvent, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { cn } from '../utils/cn';

/**
 * A modal over a dimmed page: heading, a line under it, a close button. Escape and a click outside close it; the first
 * field (or the close button) gets focus when it opens. `isWide` for a table inside.
 */
export function Dialog({ title, description, onClose, children, isWide = false }: {
  title: string;
  description?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  isWide?: boolean;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const close = useEffectEvent(() => onClose());

  // Once, on opening: a new onClose on every render must not move the focus while the user types
  useEffect(() => {
    const panel = panelRef.current;
    const first = panel?.querySelector<HTMLElement>('input, select, textarea') ?? panel?.querySelector<HTMLElement>('button');
    first?.focus();
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-center p-4 overflow-y-auto bg-black/55 fade-in"
      onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div ref={panelRef} role="dialog" aria-modal="true" aria-labelledby={titleId} className={cn('w-full my-auto', isWide ? 'max-w-3xl' : 'max-w-lg', ' bg-bg border-t-2 border-rule rounded-[4px] px-6 pt-5 pb-6')}>
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2 id={titleId} className="m-0 font-display font-semibold text-2xl tracking-[-0.02em] text-fg">{title}</h2>
            {description && <p className="m-0 mt-1 text-sm text-fg-2">{description}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="shrink-0 p-1.5 bg-transparent border-0 text-fg-2 cursor-pointer rounded-[2px] hover:text-fg">
            <X size={18} aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
