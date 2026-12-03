import { useState } from 'react';
import { Info, X } from 'lucide-react';
import { aiService } from '../service/aiService';
import { useAuth } from '../context/useAuth';
import { aiPrivacySeenKey, aiPrivacyText } from '../utils/aiPrivacy';
import { useLoad } from '../utils/useLoad';
import { Divider } from './ui';
import { ErrorBox } from './sdu';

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
  const status = useLoad(() => aiService.getStatus());
  const [isDismissed, setIsDismissed] = useState(false);

  if (isDismissed) return null;
  if (status.error && !dismissible) {
    return (
      <>
        {heading && <Divider label={heading} />}
        <ErrorBox message="Could not check which AI service SSPMS uses." onRetry={status.reload} />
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
      <div className="flex items-start gap-2.5 mb-5 px-3.5 py-3 border border-border border-l-[3px] border-l-accent rounded-[3px] bg-surface text-xs text-fg-muted">
        <Info size={14} className="shrink-0 mt-px text-accent" aria-hidden />
        <p className="m-0 flex-1 leading-relaxed">{aiPrivacyText(status.data)}</p>
        {dismissible && (
          <button
            type="button"
            onClick={dismiss}
            aria-label="Dismiss the AI privacy note"
            className="shrink-0 bg-transparent border-0 p-0.5 text-fg-subtle cursor-pointer rounded-[2px] hover:text-fg focus-visible:outline-2 focus-visible:outline-accent"
          >
            <X size={14} />
          </button>
        )}
      </div>
    </>
  );
}
