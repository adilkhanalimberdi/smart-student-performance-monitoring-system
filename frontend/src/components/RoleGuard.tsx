import type React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import type { Role } from '../types';
import { canOpen, homePath, paths } from '../routes';

/** Where the login page sends a user back to, and the error it shows (e.g. a failed SDU sign-in). */
export interface LoginState {
  from?: string;
  /** Whose session ended on `from`: only that user is sent back there, not the next one at this computer. */
  fromUser?: string;
  error?: string;
}

/** Sends visitors to the login page (remembering where they wanted to go) and other roles to their own home. */
export function RoleGuard({ role, previousUser, children }: {
  role: Role | null;
  /** The user whose session just ended (expired), if any. */
  previousUser?: string;
  children: React.ReactNode;
}) {
  const location = useLocation();
  if (!role) {
    const from = `${location.pathname}${location.search}`;
    const state: LoginState | undefined = from === '/' ? undefined : { from, fromUser: previousUser };
    return <Navigate to={paths.login} replace state={state} />;
  }
  if (!canOpen(role, location.pathname)) {
    return <Navigate to={homePath(role)} replace />;
  }
  return <>{children}</>;
}
