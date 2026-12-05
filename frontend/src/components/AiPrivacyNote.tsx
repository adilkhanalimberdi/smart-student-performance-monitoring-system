import { useState } from 'react';
import { Info, X } from 'lucide-react';
import { aiService } from '../service/aiService';
import { useAuth } from '../context/useAuth';
import { aiPrivacySeenKey, aiPrivacyText } from '../utils/aiPrivacy';
import { useLoad } from '../utils/useLoad';
import { Divider } from './ui';
import { Skeleton } from './skeleton';
import { ErrorBox } from './sdu';
import { cn } from '../utils/cn';

function readSeen(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    // Storage blocked (private mode): treat the note as not seen, so it is shown rather than hidden
    return false;
  }
}

/**
 * Tells students which AI service receives their data (D4). Shown only while AI is on. On the dashboard it can be
 * dismissed once per user; in Settings it stays, with an error and retry when the AI status cannot be loaded.
 */
export function AiPrivacyNote({ dismissible = false, heading }: { dismissible?: boolean; heading?: string }) {
  const { user } = useAuth();
  const status = useLoad(() => aiService.getStatus(), [], { cacheAs: 'ai-status' });
  const [isDismissed, setIsDismissed] = useState(false);

  if (isDismissed) return null;
  // In Settings the section holds its place while loading, so the sections under it do not jump when it arrives
  if (heading && status.loading && !status.data) {
    return (
      <>
        <Divider label={heading} />
        <div className="mt-4 pl-[27px]" aria-hidden><Skeleton className="h-3.5 w-full mb-2.5" /><Skeleton className="h-3.5 w-3/4" /></div>
      </>
    );
  }
  if (status.error && !dismissible) {
    return (
      <>
        {heading && <Divider label={heading} />}
        <ErrorBox message="Could not check which AI service SSPMS uses." onRetry={status.reload} />
      </>
    );
  }
  if (heading && status.data && !status.data.isEnabled) {
    return (
      <>
        <Divider label={heading} />
        <p className="m-0 mt-4 text-[15px] text-fg-2">AI features are switched off on this server, so no data goes to an AI service.</p>
      </>
    );
  }
  // On the dashboard the note is extra information: while loading or after an error nothing is shown
  if (!status.data?.isEnabled) return null;
  const key = aiPrivacySeenKey(user?.username, status.data);
  if (dismissible && readSeen(key)) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(key, '1');
    } catch {
      // Storage blocked: the note is hidden now and comes back on the next visit, which errs on telling the student
    }
    setIsDismissed(true);
  };

  return (
    <>
      {heading && <Divider label={heading} />}
      {/* On Home a footnote under a line; under its own heading in Settings, plain text */}
      <div className={cn('flex items-start gap-3 text-fg-2', heading ? 'mt-4 text-[15px]' : 'mt-14 mb-2 pt-4 border-t border-line text-[13px]')}>
        <Info size={15} className="shrink-0 mt-0.5 text-accent" aria-hidden />
        <p className="m-0 flex-1 leading-relaxed max-w-[760px]">{aiPrivacyText(status.data)}</p>
        {dismissible && (
          <button
            type="button"
            onClick={dismiss}
            aria-label="Dismiss the AI privacy note"
            className="shrink-0 bg-transparent border-0 p-0.5 text-fg-3 cursor-pointer rounded-[2px] hover:text-fg"
          >
            <X size={14} />
          </button>
        )}
      </div>
    </>
  );
}
