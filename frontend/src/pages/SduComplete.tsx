import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import type { Role } from '../types';
import { useAuth } from '../context/useAuth';
import { toDesignRole, sduErrorMessage } from '../utils';
import { paths } from '../routes';
import { LoginLayout } from './Login';

/** Signed in (go home), or not signed in with the message to show on the login page, if any. */
export type SduCompleteResult = { role: Role } | { error: string | null };

/**
 * Landing page of the SDU callback redirect: trades the one-time code for our session, or reports the error.
 */
export function SduComplete({ dark, onToggleDark, onDone }: {
  dark: boolean;
  onToggleDark: () => void;
  onDone: (result: SduCompleteResult) => void;
}) {
  const { user, loginWithSduCode } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const started = useRef(false);

  useEffect(() => {
    // Strict mode runs effects twice; the code is single use
    if (started.current) return;
    started.current = true;

    const params = new URLSearchParams(location.search);
    const code = params.get('code');
    const error = params.get('error');
    // Take the code out of the address bar and history at once, so a refresh can never send it again
    navigate(paths.sduComplete, { replace: true });

    if (error) {
      onDone({ error: sduErrorMessage(error) });
      return;
    }
    if (!code) {
      // A refresh of this page: signed in already if the first exchange finished, otherwise just sign in again
      onDone(user ? { role: toDesignRole(user.role) } : { error: null });
      return;
    }

    loginWithSduCode(code)
      .then(signedIn => {
        toast.success(`Welcome, ${signedIn.fullName || signedIn.username}! Your SDU data is being loaded.`);
        onDone({ role: toDesignRole(signedIn.role) });
      })
      .catch(() => onDone({ error: sduErrorMessage('invalid_state') }));
  }, [location.search, navigate, user, loginWithSduCode, onDone]);

  return (
    <LoginLayout dark={dark} onToggleDark={onToggleDark}>
      <div role="status" className="py-6 text-fg-2"><h2 className="m-0 font-display font-semibold text-[28px] tracking-[-0.02em] pb-3 border-b-2 border-rule text-fg">Signing in</h2><p className="m-0 mt-4">Finishing SDU sign-in...</p></div>
    </LoginLayout>
  );
}

export default SduComplete;
