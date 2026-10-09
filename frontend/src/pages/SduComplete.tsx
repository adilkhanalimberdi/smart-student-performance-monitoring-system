import { useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import type { Role } from '../types';
import { useAuth } from '../context/useAuth';
import { toDesignRole, sduErrorMessage } from '../utils';
import { LoginLayout } from './Login';

/**
 * Landing page of the SDU callback redirect: trades the one-time code for our session, or reports the error.
 */
export function SduComplete({ dark, onToggleDark, onDone }: {
  dark: boolean;
  onToggleDark: () => void;
  onDone: (result: { role: Role } | { error: string }) => void;
}) {
  const { loginWithSduCode } = useAuth();
  const started = useRef(false);

  useEffect(() => {
    // Strict mode runs effects twice; the code is single use
    if (started.current) return;
    started.current = true;

    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const error = params.get('error');
    window.history.replaceState(null, '', '/');

    if (error || !code) {
      onDone({ error: sduErrorMessage(error || 'invalid_request') });
      return;
    }

    loginWithSduCode(code)
      .then(user => {
        toast.success(`Welcome, ${user.fullName || user.username}! Your SDU data is being loaded.`);
        onDone({ role: toDesignRole(user.role) });
      })
      .catch(() => onDone({ error: sduErrorMessage('invalid_state') }));
  }, [loginWithSduCode, onDone]);

  return (
    <LoginLayout dark={dark} onToggleDark={onToggleDark}>
      <div className="text-sm text-fg-muted text-center py-6">Finishing SDU sign-in...</div>
    </LoginLayout>
  );
}

export default SduComplete;
