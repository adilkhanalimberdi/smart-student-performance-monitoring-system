import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Send, Unplug } from 'lucide-react';
import { Btn, Divider, Skeleton } from '../components';
import type { TelegramLink } from '../types';
import { userService } from '../service/userService';
import { useLoad } from '../utils';
import { buttonClass } from '../utils/buttonClass';
import { fmtDateTime } from '../utils/format';

// While the user is in Telegram pressing Start, check this often whether the chat got connected
const LINK_POLL_MS = 3000;

/**
 * D35: the same notifications as on the site, in Telegram. Connecting opens the bot with a one-time code; the section
 * is hidden when the server has no bot.
 */
export function TelegramNotifications() {
  const { data: status, loading, error, reload } = useLoad(() => userService.getTelegram());
  const [link, setLink] = useState<TelegramLink | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const isWaiting = Boolean(link) && !status?.isConnected;
  useEffect(() => {
    if (!isWaiting || !link) return;
    const timer = window.setInterval(() => {
      if (Date.parse(link.expiresAt) < Date.now()) setLink(null);
      else reload();
    }, LINK_POLL_MS);
    return () => window.clearInterval(timer);
  }, [isWaiting, link, reload]);

  if (loading && !status) {
    return (
      <div aria-hidden>
        <Divider label="Telegram" />
        <Skeleton className="h-4 w-full max-w-[520px] mt-4 mb-4" />
        <Skeleton className="h-8 w-40" />
      </div>
    );
  }
  // Without a bot on the server, or when the status cannot be read, the section stays out of the way
  if (error || !status?.isAvailable) return null;

  async function connect() {
    setIsBusy(true);
    try {
      setLink(await userService.createTelegramLink());
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not create a Telegram link');
    } finally {
      setIsBusy(false);
    }
  }

  async function disconnect() {
    setIsBusy(true);
    try {
      await userService.disconnectTelegram();
      setLink(null);
      reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not disconnect Telegram');
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <>
      <Divider label="Telegram" />
      {status.isConnected ? (
        <>
          <p role="status" className="m-0 mt-4 mb-4 text-fg-2">
            Connected{status.connectedAt ? ` on ${fmtDateTime(status.connectedAt)}` : ''}. New notifications also arrive in
            Telegram. Sending /stop to the bot or blocking it turns them off too.
          </p>
          <Btn variant="danger" size="sm" onClick={disconnect} disabled={isBusy}>
            <Unplug size={14} aria-hidden /> {isBusy ? 'Disconnecting...' : 'Disconnect Telegram'}
          </Btn>
        </>
      ) : (
        <>
          <p className="m-0 mt-4 mb-4 text-fg-2">
            Get the same notifications as here in Telegram: absences close to the limit, risk changes and SDU access. Each
            message carries its course names and figures and goes through Telegram's servers.
          </p>
          {link ? (
            <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <a href={link.url} target="_blank" rel="noopener noreferrer" className={buttonClass('primary', 'sm')}>
                <Send size={14} aria-hidden /> Open the bot and press Start
              </a>
              <span className="text-[13px] text-fg-3">Waiting for Telegram… the link works until {fmtDateTime(link.expiresAt)}.</span>
            </div>
          ) : (
            <Btn variant="secondary" size="sm" onClick={connect} disabled={isBusy}>
              <Send size={14} aria-hidden /> {isBusy ? 'Preparing...' : 'Connect Telegram'}
            </Btn>
          )}
        </>
      )}
    </>
  );
}
