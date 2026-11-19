import type React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import type { Role } from '../types';
import { canOpen, homePath, paths } from '../routes';

/** Where the login page sends a user back to, and the error it shows (e.g. a failed SDU sign-in). */
export interface LoginState {
  from?: string;
  error?: string;
}

/** Sends visitors to the login page (remembering where they wanted to go) and other roles to their own home. */
export function RoleGuard({ role, children }: { role: Role | null; children: React.ReactNode }) {
  const location = useLocation();
  if (!role) {
    const from = `${location.pathname}${location.search}`;
    return <Navigate to={paths.login} replace state={from === '/' ? undefined : { from } satisfies LoginState} />;
  }
  if (!canOpen(role, location.pathname)) {
    return <Navigate to={homePath(role)} replace />;
  }
  return <>{children}</>;
}
