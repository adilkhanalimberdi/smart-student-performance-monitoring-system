import React, { useState } from 'react';
import type { Role } from '../types';
import { Btn, Input, Select } from '../components/ui';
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

const seedCredentials: Record<Role, { u: string; p: string }> = {
  student: { u: 'alimberdi', p: 'student123' },
  teacher: { u: 'weeebdev', p: 'teacher123' },
  advisor: { u: 'advisor', p: 'advisor123' },
  admin: { u: 'admin', p: 'admin123' },
};

export function Login({ onLogin, dark, onToggleDark }: LoginProps) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [role, setRole] = useState<Role>('admin');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { login } = useAuth();

  const handleRoleChange = (newRole: Role) => {
    setRole(newRole);
    const creds = seedCredentials[newRole];
    if (creds) {
      setUsername(creds.u);
      setPassword(creds.p);
    }
  };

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
      console.warn('Backend login attempt:', serverMsg);
      setError(
        serverMsg
          ? `${serverMsg}. You can also use direct Demo Sign-in below.`
          : 'Could not connect to authentication server. You can sign in using Demo mode.'
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const handleDemoSignIn = () => {
    toast.success(`Signed in as demo ${role}`);
    onLogin(role);
  };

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
          <span className="font-semibold text-sm text-fg">SPMS</span>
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
              placeholder="your.username"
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

            {/* Role selector — shown for demo navigation */}
            <div>
              <Select
                label="Sign in as (demo)"
                value={role}
                onChange={v => handleRoleChange(v as Role)}
                options={[
                  { value: 'student', label: 'Student — Mara Osei' },
                  { value: 'teacher', label: 'Teacher — Dr. Sandra Reyes' },
                  { value: 'advisor', label: 'Advisor — Carlos Vega' },
                  { value: 'admin', label: 'Admin — Rita Mensah' },
                ]}
              />
              <p className="text-[11px] text-fg-subtle mt-1">
                Demo only — role selector not present in production.
              </p>
            </div>

            {error && (
              <div className="text-xs text-risk-high px-2 py-1.5 border border-risk-high rounded-[2px] bg-risk-high/5">
                {error}
              </div>
            )}

            <Btn
              type="submit"
              variant="primary"
              disabled={isSubmitting}
              className="w-full mt-1"
            >
              {isSubmitting ? 'Signing in...' : 'Sign in'}
            </Btn>

            <Btn
              type="button"
              variant="secondary"
              onClick={handleDemoSignIn}
              className="w-full"
            >
              Sign in as Demo ({role})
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
