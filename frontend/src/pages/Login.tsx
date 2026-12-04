import React, { useState } from 'react';
import { Btn, Input } from '../components/ui';
import { Sun, Moon, GraduationCap, ChevronDown } from 'lucide-react';
import { Mark } from '../components/Shell';
import { useAuth } from '../context/useAuth';
import { authService } from '../service/authService';
import axios from 'axios';
import toast from 'react-hot-toast';
import { cn } from '../utils/cn';

interface LoginProps {
  dark: boolean;
  onToggleDark: () => void;
  initialError?: string | null;
}

/**
 * The signed-out frame: what SPMS does on the left, the form on the right; stacked on phones. Also used while SDU
 * sign-in completes.
 */
export function LoginLayout({ dark, onToggleDark, children }: {
  dark: boolean;
  onToggleDark: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-bg text-fg flex flex-col">
      <header className="flex items-center justify-between px-5 sm:px-10 lg:px-14 py-5 max-w-[1320px] w-full mx-auto">
        <span className="inline-flex items-center gap-2.5 font-display font-bold text-xl tracking-[-0.02em]"><Mark />SPMS</span>
        <button
          type="button"
          onClick={onToggleDark}
          aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
          className="p-2 bg-transparent border-0 text-fg-2 cursor-pointer hover:text-fg rounded-[2px]"
        >
          {dark ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
        </button>
      </header>

      <main className="flex-1 grid lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-12 lg:gap-20 items-center px-5 sm:px-10 lg:px-14 pt-6 pb-14 max-w-[1320px] w-full mx-auto">
        <section aria-labelledby="pitch">
          <p className="m-0 text-xs font-medium uppercase tracking-[0.08em] text-fg-3">Student Performance Monitoring · SDU</p>
          <h1 id="pitch" className="m-0 mt-4 font-display font-semibold text-[38px] sm:text-[58px] leading-[1.02] tracking-[-0.035em] max-w-[680px] text-balance">
            Know which course needs you, <span className="text-accent">before</span> the limit does.
          </h1>
          <p className="m-0 mt-5 text-[17px] text-fg-2 max-w-[540px]">
            SPMS reads your grades and absences from SDU and shows one risk score, built from parts you can check.
          </p>
          <ol className="hidden sm:grid grid-cols-3 m-0 mt-12 p-0 list-none border-t-2 border-rule max-w-[620px]">
            {[
              ['01', 'Sign in with SDU', 'Your data arrives from SDU Platform.'],
              ['02', 'See the score', 'Grades and absences, added up.'],
              ['03', 'Act early', 'Your advisor sees it too.'],
            ].map(([step, title, text], i) => (
              <li key={step} className={cn('pt-4 pr-5', i > 0 && 'pl-5 border-l border-line')}>
                <span className="font-mono text-xs text-fg-3">{step}</span>
                <div className="mt-1.5 font-medium">{title}</div>
                <div className="text-sm text-fg-2">{text}</div>
              </li>
            ))}
          </ol>
        </section>

        <div className="w-full max-w-[420px] lg:justify-self-end">
          {children}
        </div>
      </main>
    </div>
  );
}

export function Login({ dark, onToggleDark, initialError }: LoginProps) {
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
      <h2 className="m-0 font-display font-semibold text-[28px] tracking-[-0.02em] pb-3 border-b-2 border-rule">Sign in</h2>
      <p className="m-0 mt-4 text-fg-2">Students sign in with their SDU portal account.</p>

      <Btn variant="primary" onClick={handleSduSignIn} disabled={redirecting} className="w-full mt-5 h-12 text-[15px]">
        <GraduationCap size={18} aria-hidden />
        {redirecting ? 'Redirecting to SDU...' : 'Sign in with SDU'}
      </Btn>
      <p className="m-0 mt-3 text-[13px] text-fg-3 leading-relaxed">
        You log in and confirm access on SDU Platform. We never see your SDU password; we only receive your
        profile, schedule, grades, absences and transcript.
      </p>

      {error && (
        <p role="alert" className="m-0 mt-5 pl-3 py-1 border-l-2 border-risk-high text-sm text-risk-high">{error}</p>
      )}

      <div className="mt-8 border-t border-line pt-4">
        <button
          type="button"
          onClick={() => setStaffOpen(o => !o)}
          aria-expanded={staffOpen}
          aria-controls="staff-sign-in"
          className="flex items-center justify-between w-full bg-transparent border-0 p-0 py-1 cursor-pointer text-sm font-medium text-fg-2 hover:text-fg font-inherit rounded-[2px]"
        >
          Advisors and staff: username and password
          <ChevronDown size={16} aria-hidden className={cn('transition-transform motion-reduce:transition-none', staffOpen && 'rotate-180')} />
        </button>

        {staffOpen && (
          <form id="staff-sign-in" onSubmit={handleSubmit} className="flex flex-col gap-4 mt-5 fade-in">
            <Input label="Username" value={username} onChange={setUsername} autoComplete="username" required />
            <Input label="Password" type="password" value={password} onChange={setPassword} autoComplete="current-password" required />
            <Btn type="submit" variant="secondary" disabled={isSubmitting} className="w-full mt-1">
              {isSubmitting ? 'Signing in...' : 'Sign in'}
            </Btn>
          </form>
        )}
      </div>
    </LoginLayout>
  );
}

export default Login;
