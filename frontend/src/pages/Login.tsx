import React, { useState } from 'react';
import type { Role } from '../types';
import { Btn, Input } from '../components/ui';
import { Sun, Moon, GraduationCap, ChevronDown } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { toDesignRole } from '../utils';
import { authService } from '../service/authService';
import axios from 'axios';
import toast from 'react-hot-toast';
import { cn } from '../utils/cn';

interface LoginProps {
  /** Called after a successful staff sign-in; the router already sends the user on. */
  onLogin?: (role: Role) => void;
  dark: boolean;
  onToggleDark: () => void;
  initialError?: string | null;
}

export function LoginLayout({ dark, onToggleDark, children }: {
  dark: boolean;
  onToggleDark: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-bg text-fg flex flex-col">
      <div className="flex items-center justify-between px-5 py-3 border-b border-border bg-surface">
        <div className="flex items-center gap-2">
          <img
            src="/favicon.svg"
            alt="SPMS Logo"
            className="w-4 h-4 block shrink-0"
          />
          <span className="font-semibold text-sm text-fg">SPMS - Student Performance Monitoring System</span>
        </div>
        <button
          onClick={onToggleDark}
          className="bg-transparent border border-border rounded-[3px] text-fg-muted cursor-pointer px-1.5 py-1 flex items-center hover:text-fg hover:bg-surface-muted transition-colors"
          title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {dark ? <Sun size={13} /> : <Moon size={13} />}
        </button>
      </div>

      <div className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-[360px] border border-border bg-surface px-7 py-8 rounded-[4px] shadow-sm">
          {children}
        </div>
      </div>
    </div>
  );
}

export function Login({ onLogin, dark, onToggleDark, initialError }: LoginProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(initialError || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [staffOpen, setStaffOpen] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const { login } = useAuth();

  function handleSduSignIn() {
    setRedirecting(true);
    window.location.assign(authService.sduAuthorizeUrl());
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setError('Username and password are required.');
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      const authUser = await login({ username: username.trim(), password: password.trim() });
      toast.success(`Welcome back, ${authUser.fullName || authUser.username}!`);
      onLogin?.(toDesignRole(authUser.role));
    } catch (err: unknown) {
      let serverMsg: string | undefined;
      if (axios.isAxiosError(err)) {
        serverMsg = (err.response?.data as { message?: string } | undefined)?.message || err.message;
      } else if (err instanceof Error) {
        serverMsg = err.message;
      }
      setError(serverMsg || 'Invalid credentials or could not connect to server.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <LoginLayout dark={dark} onToggleDark={onToggleDark}>
      <div className="mb-6">
        <h1 className="text-[17px] font-semibold mb-1 text-fg">Sign in</h1>
        <p className="text-xs text-fg-muted">
          Students sign in with their SDU portal account.
        </p>
      </div>

      <Btn variant="primary" onClick={handleSduSignIn} disabled={redirecting} className="w-full">
        <GraduationCap size={15} />
        {redirecting ? 'Redirecting to SDU...' : 'Sign in with SDU'}
      </Btn>
      <p className="text-[11px] text-fg-subtle mt-2 leading-relaxed">
        You log in and confirm access on SDU Platform. We never see your SDU password; we only receive your
        profile, schedule, grades, absences and transcript.
      </p>

      {error && (
        <div className="text-xs text-risk-high px-2 py-1.5 mt-4 border border-risk-high rounded-[2px] bg-risk-high/5">
          {error}
        </div>
      )}

      <div className="mt-6 border-t border-border pt-4">
        <button
          type="button"
          onClick={() => setStaffOpen(o => !o)}
          className="flex items-center justify-between w-full bg-transparent border-0 p-0 cursor-pointer text-xs font-medium text-fg-muted hover:text-fg font-inherit"
        >
          Sign in with username and password
          <ChevronDown size={13} className={cn('transition-transform', staffOpen && 'rotate-180')} />
        </button>

        {staffOpen && (
          <form onSubmit={handleSubmit} className="flex flex-col gap-3.5 mt-4">
            <Input
              label="Username"
              value={username}
              onChange={setUsername}
              placeholder="e.g. johndoe"
              required
            />
            <Input
              label="Password"
              type="password"
              value={password}
              onChange={setPassword}
              placeholder="••••••••"
              required
            />
            <Btn
              type="submit"
              variant="secondary"
              disabled={isSubmitting}
              className="w-full mt-1"
            >
              {isSubmitting ? 'Signing in...' : 'Sign in'}
            </Btn>
          </form>
        )}
      </div>
    </LoginLayout>
  );
}

export default Login;
