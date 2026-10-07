import React, { useState } from 'react';
import type { Role } from '../types';
import { Btn, Input } from '../components/ui';
import { Sun, Moon } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { toDesignRole } from '../utils';
import axios from 'axios';
import toast from 'react-hot-toast';

interface LoginProps {
  onLogin: (role: Role) => void;
  dark: boolean;
  onToggleDark: () => void;
}

export function Login({ onLogin, dark, onToggleDark }: LoginProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { login } = useAuth();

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
      onLogin(toDesignRole(authUser.role));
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
    <div className="min-h-screen bg-bg text-fg flex flex-col">
      {/* Minimal header */}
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

      {/* Form */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-[360px] border border-border bg-surface px-7 py-8 rounded-[4px] shadow-sm">
          <div className="mb-6">
            <h1 className="text-[17px] font-semibold mb-1 text-fg">Sign in</h1>
            <p className="text-xs text-fg-muted">
              Student Performance Monitoring System
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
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

            {error && (
              <div className="text-xs text-risk-high px-2 py-1.5 border border-risk-high rounded-[2px] bg-risk-high/5">
                {error}
              </div>
            )}

            <Btn
              type="submit"
              variant="primary"
              disabled={isSubmitting}
              className="w-full mt-2"
            >
              {isSubmitting ? 'Signing in...' : 'Sign in'}
            </Btn>
          </form>

          <p className="text-[11px] text-fg-subtle mt-5 text-center leading-relaxed">
            Access is restricted to authorized university staff and students.
            <br />Contact your administrator if you cannot sign in.
          </p>
        </div>
      </div>
    </div>
  );
}

export default Login;
