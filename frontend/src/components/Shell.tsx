import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  House, BookOpen, CalendarDays, FileText, Sparkles, Users, ListChecks, Bell, Settings, BarChart2, GraduationCap,
  Sliders, Sun, Moon, LogOut, Menu, X, CircleHelp,
} from 'lucide-react';
import type { Role } from '../types';
import { useAuth } from '../context/useAuth';
import { cn } from '../utils/cn';
import { alertService, ALERTS_CHANGED } from '../service/alertService';
import { isNavItemActive, paths } from '../routes';
import { requestTour } from '../utils/tour';

/** `alsoActiveUnder`: pages below another address that belong to this item. */
type NavItem = { label: string; to: string; icon: React.ElementType; alsoActiveUnder?: string; isUnreadCount?: boolean; isPhoneTab?: boolean };

const navByRole: Record<Role, NavItem[]> = {
  student: [
    { label: 'Home', to: paths.home, icon: House, isPhoneTab: true },
    { label: 'Courses', to: paths.courses, icon: BookOpen, isPhoneTab: true },
    { label: 'Schedule', to: paths.schedule, icon: CalendarDays, isPhoneTab: true },
    { label: 'Record', to: paths.record, icon: FileText, isPhoneTab: true },
    { label: 'Assistant', to: paths.assistant, icon: Sparkles, isPhoneTab: true },
    { label: 'Notifications', to: paths.notifications, icon: Bell, isUnreadCount: true },
  ],
  advisor: [
    // A student's page belongs to the list
    { label: 'Students', to: paths.home, icon: Users, alsoActiveUnder: paths.students, isPhoneTab: true },
    { label: 'Follow-ups', to: paths.followUps, icon: ListChecks, isPhoneTab: true },
    { label: 'Notifications', to: paths.notifications, icon: Bell, isUnreadCount: true, isPhoneTab: true },
  ],
  admin: [
    { label: 'Overview', to: paths.home, icon: BarChart2, isPhoneTab: true },
    { label: 'Students', to: paths.students, icon: GraduationCap, isPhoneTab: true },
    { label: 'Staff', to: paths.staff, icon: Users, isPhoneTab: true },
    { label: 'Risk formula', to: paths.riskFormula, icon: Sliders, isPhoneTab: true },
  ],
};

const roleLabels: Record<Role, string> = { student: 'Student', advisor: 'Advisor', admin: 'Administrator' };

/** The SPMS mark: a position on a scale. */
export function Mark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 26 26" aria-hidden className="shrink-0">
      <rect x="1" y="1" width="24" height="24" rx="3" fill="none" stroke="var(--fg)" strokeWidth="2" />
      <path d="M6 18h14" stroke="var(--fg)" strokeWidth="2" />
      <circle cx="15" cy="11" r="3.2" fill="var(--accent)" />
    </svg>
  );
}

function Wordmark() {
  return (
    <Link to={paths.home} aria-label="SPMS, home" className="inline-flex items-center gap-2.5 no-underline text-fg font-display font-bold text-xl tracking-[-0.02em] rounded-[2px]">
      <Mark />SPMS
    </Link>
  );
}

/** Unread alerts for students and advisors: on page change, after alerts are read, and every 2 minutes. */
function useUnreadCount(role: Role, pathname: string): number {
  const hasAlerts = role !== 'admin';
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    if (!hasAlerts) return;
    let isCancelled = false;
    const refresh = () => {
      alertService.unreadCount()
        .then(count => { if (!isCancelled) setUnread(count); })
        .catch(err => console.warn('Unread count failed', err));
    };
    refresh();
    window.addEventListener(ALERTS_CHANGED, refresh);
    const timer = window.setInterval(refresh, 120_000);
    return () => {
      isCancelled = true;
      window.removeEventListener(ALERTS_CHANGED, refresh);
      window.clearInterval(timer);
    };
  }, [hasAlerts, pathname]);
  return hasAlerts ? unread : 0;
}

interface ShellProps {
  role: Role;
  onLogout: () => void;
  dark: boolean;
  onToggleDark: () => void;
  children: React.ReactNode;
}

/** The frame of every signed-in page (DESIGN_SYSTEM §5): a text sidebar on desktops, a top bar and tabs on phones. */
export function Shell({ role, onLogout, dark, onToggleDark, children }: ShellProps) {
  const { pathname } = useLocation();
  const { user, logout } = useAuth();
  const unread = useUnreadCount(role, pathname);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  // Any change of page (menu, Back) closes the phone menu. Adjusted while rendering, as React recommends.
  const [menuPathname, setMenuPathname] = useState(pathname);
  if (menuPathname !== pathname) {
    setMenuPathname(pathname);
    setIsMenuOpen(false);
  }

  // Every page opens at its top, not at the scroll position of the previous one
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);

  useEffect(() => {
    if (!isMenuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setIsMenuOpen(false); menuButtonRef.current?.focus(); }
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [isMenuOpen]);

  const handleLogout = async () => {
    try {
      await logout();
    } catch (err) {
      console.error('Logout failed', err);
    }
    onLogout();
  };

  const items = navByRole[role];
  const userName = user?.fullName || user?.username || roleLabels[role];
  const countOf = (item: NavItem) => (item.isUnreadCount && unread > 0 ? (unread > 99 ? '99+' : String(unread)) : null);

  const accountActions = (
    <div className="flex flex-col gap-0.5 text-sm">
      <Link to={paths.settings} className="flex items-center gap-2.5 py-1.5 text-fg-2 no-underline hover:text-fg rounded-[2px]">
        <Settings size={15} aria-hidden /> Settings
      </Link>
      {role === 'student' && (
        <button type="button" onClick={() => { setIsMenuOpen(false); requestTour(); }} className="flex items-center gap-2.5 py-1.5 bg-transparent border-0 p-0 text-left text-fg-2 cursor-pointer font-inherit text-sm hover:text-fg rounded-[2px]">
          <CircleHelp size={15} aria-hidden /> Show guide
        </button>
      )}
      <button type="button" onClick={onToggleDark} className="flex items-center gap-2.5 py-1.5 bg-transparent border-0 p-0 text-left text-fg-2 cursor-pointer font-inherit text-sm hover:text-fg rounded-[2px]">
        {dark ? <Sun size={15} aria-hidden /> : <Moon size={15} aria-hidden />} {dark ? 'Light theme' : 'Dark theme'}
      </button>
      <button type="button" onClick={handleLogout} className="flex items-center gap-2.5 py-1.5 bg-transparent border-0 p-0 text-left text-fg-2 cursor-pointer font-inherit text-sm hover:text-risk-high rounded-[2px]">
        <LogOut size={15} aria-hidden /> Log out
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-bg text-fg lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[300] focus:px-3 focus:py-2 focus:bg-fg focus:text-bg">
        Skip to content
      </a>

      {/* Desktop: the text sidebar */}
      <aside className="hidden lg:flex flex-col gap-7 sticky top-0 h-screen px-6 py-7 ink-panel border-r border-line">
        <Wordmark />
        <nav aria-label="Main" className="flex flex-col">
          {items.map(item => {
            const isActive = isNavItemActive(item, pathname);
            return (
              <Link
                key={item.to}
                to={item.to}
                data-tour={item.isUnreadCount ? 'notifications' : undefined}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'nav-link relative flex items-center justify-between py-[7px] no-underline text-[15px] rounded-[2px] transition-colors',
                  isActive ? 'text-fg font-semibold before:absolute before:-inset-x-6 before:inset-y-0 before:-z-10 before:bg-white/[0.09] before:shadow-[inset_3px_0_0_var(--fg)]' : 'text-fg-2 hover:text-fg'
                )}
              >
                {item.label}
                {countOf(item) && <span className="font-mono text-xs text-fg-3" aria-label={`${countOf(item)} unread`}>{countOf(item)}</span>}
              </Link>
            );
          })}
        </nav>
        <div data-tour="account" className="mt-auto pt-4 border-t border-line">
          <div className="mb-3">
            <div className="text-sm font-medium text-fg truncate">{userName}</div>
            <div className="text-[13px] text-fg-2">{roleLabels[role]}</div>
          </div>
          {accountActions}
        </div>
      </aside>

      {/* Phone and tablet: top bar */}
      <header className="lg:hidden sticky top-0 z-40 flex items-center justify-between h-14 px-4 ink-panel border-b border-line">
        <Wordmark />
        <div className="flex items-center gap-1">
          {role !== 'admin' && (
            <Link to={paths.notifications} data-tour="notifications" aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'} className="relative p-2 text-fg-2 hover:text-fg rounded-[2px]">
              <Bell size={20} aria-hidden />
              {unread > 0 && <span aria-hidden className="absolute top-1 right-1 min-w-4 h-4 px-1 rounded-full bg-accent text-accent-fg text-[10px] font-semibold leading-4 text-center">{unread > 99 ? '99+' : unread}</span>}
            </Link>
          )}
          <button
            ref={menuButtonRef}
            data-tour="account"
            type="button"
            onClick={() => setIsMenuOpen(open => !open)}
            aria-expanded={isMenuOpen}
            aria-controls="account-menu"
            aria-label={isMenuOpen ? 'Close menu' : 'Open menu'}
            className="p-2 bg-transparent border-0 text-fg-2 cursor-pointer hover:text-fg rounded-[2px]"
          >
            {isMenuOpen ? <X size={20} aria-hidden /> : <Menu size={20} aria-hidden />}
          </button>
        </div>
        {isMenuOpen && (
          <>
            <div className="fixed inset-0 top-14 bg-black/40 z-30 fade-in" onClick={() => setIsMenuOpen(false)} aria-hidden />
            <div id="account-menu" className="absolute left-0 right-0 top-14 z-40 px-5 py-5 bg-panel border-b-2 border-rule menu-enter">
              <div className="mb-4">
                <div className="text-[15px] font-medium text-fg">{userName}</div>
                <div className="text-[13px] text-fg-2">{roleLabels[role]}</div>
              </div>
              {items.filter(item => !item.isPhoneTab).map(item => (
                <Link key={item.to} to={item.to} className="flex items-center justify-between py-2 text-[15px] text-fg no-underline border-b border-line mb-2">
                  {item.label}{countOf(item) && <span className="font-mono text-xs text-fg-3">{countOf(item)}</span>}
                </Link>
              ))}
              {accountActions}
            </div>
          </>
        )}
      </header>

      <main id="main" tabIndex={-1} className="min-w-0 outline-none">
        <div className="w-full max-w-[1180px] mx-auto px-4 sm:px-8 lg:px-14 pt-6 lg:pt-8 pb-28 lg:pb-24">
          {children}
        </div>
      </main>

      {/* Phone and tablet: the role's main pages as tabs */}
      <nav aria-label="Main" className="lg:hidden fixed bottom-0 inset-x-0 z-40 flex ink-panel border-t border-line pb-[env(safe-area-inset-bottom)]">
        {items.filter(item => item.isPhoneTab).map(item => {
          const Icon = item.icon;
          const isActive = isNavItemActive(item, pathname);
          return (
            <Link
              key={item.to}
              to={item.to}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'nav-link relative flex-1 flex flex-col items-center gap-1 pt-2 pb-2 text-[11px] no-underline transition-colors',
                isActive ? 'text-fg font-semibold after:absolute after:top-0 after:inset-x-4 after:h-0.5 after:bg-fg' : 'text-fg-3'
              )}
            >
              <Icon size={20} aria-hidden />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export default Shell;
