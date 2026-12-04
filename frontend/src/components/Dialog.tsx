import { useEffect, useEffectEvent, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '../utils/cn';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * A modal over a dimmed page: heading, a line under it, a close button. Focus goes to the first field, Tab stays inside
 * and focus returns to where it was on closing. Escape and a click outside close it unless `isDismissible` is false
 * (for something shown only once). `isWide` for a table inside.
 */
export function Dialog({ title, description, onClose, children, isWide = false, isDismissible = true }: {
  title: string;
  description?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  isWide?: boolean;
  isDismissible?: boolean;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const isBackdropPressRef = useRef(false);
  const dismiss = useEffectEvent(() => { if (isDismissible) onClose(); });

  // Once, on opening: a new onClose on every render must not move the focus while the user types
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const panel = panelRef.current;
    const first = panel?.querySelector<HTMLElement>('input, select, textarea') ?? panel?.querySelector<HTMLElement>('button');
    first?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { dismiss(); return; }
      if (event.key !== 'Tab' || !panel) return;
      const focusable = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (focusable.length === 0) return;
      const firstItem = focusable[0];
      const lastItem = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === firstItem || !panel.contains(document.activeElement))) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && (document.activeElement === lastItem || !panel.contains(document.activeElement))) {
        event.preventDefault();
        firstItem.focus();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
      opener?.focus();
    };
  }, []);

  // On the body, so an animating page (its transform) never becomes the box the fixed overlay fills
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex justify-center p-4 overflow-y-auto bg-black/55 fade-in"
      // Only a press and release both on the dim area close it: not a drag that ends there, not its scrollbar
      onMouseDown={event => {
        isBackdropPressRef.current = event.target === event.currentTarget && event.clientX < event.currentTarget.clientWidth;
      }}
      onClick={event => {
        if (isBackdropPressRef.current && event.target === event.currentTarget && isDismissible) onClose();
        isBackdropPressRef.current = false;
      }}
    >
      <div ref={panelRef} role="dialog" aria-modal="true" aria-labelledby={titleId} className={cn('w-full my-auto', isWide ? 'max-w-3xl' : 'max-w-lg', 'dialog-enter bg-bg border border-line border-t-2 border-t-rule rounded-[4px] px-6 pt-5 pb-6')}>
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
    </div>,
    document.body
  );
}
