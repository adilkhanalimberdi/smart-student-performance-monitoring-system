import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import type { Role } from '../types';
import { useAuth } from '../context/useAuth';
import { cn } from '../utils/cn';
import { useMediaQuery } from '../utils/useMediaQuery';
import { alertService, ALERTS_CHANGED } from '../service/alertService';
import {
  LayoutDashboard, ClipboardList, FileText, Bell, CalendarDays,
  Users, Settings, LogOut, ChevronDown, AlertTriangle,
  Sun, Moon, PanelLeftClose, PanelLeftOpen,
  GraduationCap, BarChart2, Sliders, Sparkles,
} from 'lucide-react';
import { homePath, paths } from '../routes';

/** `end`: active only on exactly this URL (role homes), otherwise also on the pages below it. */
type NavItem = { label: string; to: string; icon: React.ReactNode; end?: boolean; badge?: boolean };

const navByRole: Record<Role, NavItem[]> = {
  student: [
    { label: 'Dashboard', to: paths.studentHome, icon: <LayoutDashboard size={15} />, end: true },
    { label: 'Grades & Absences', to: paths.studentCourses, icon: <ClipboardList size={15} /> },
    { label: 'Absence Limits', to: paths.studentAbsenceLimits, icon: <AlertTriangle size={15} /> },
    { label: 'Schedule', to: paths.studentSchedule, icon: <CalendarDays size={15} /> },
    { label: 'Transcript', to: paths.studentRecord, icon: <FileText size={15} /> },
    { label: 'Assistant', to: paths.studentAssistant, icon: <Sparkles size={15} /> },
    { label: 'Alerts', to: paths.notifications, icon: <Bell size={15} />, badge: true },
  ],
  advisor: [
    // Not `end`: also active on a student's page, which belongs to the list
    { label: 'My Students', to: paths.advisorHome, icon: <LayoutDashboard size={15} /> },
    { label: 'Alerts', to: paths.notifications, icon: <Bell size={15} />, badge: true },
  ],
  admin: [
    { label: 'Overview', to: paths.adminHome, icon: <BarChart2 size={15} />, end: true },
    { label: 'Students', to: paths.adminStudents, icon: <GraduationCap size={15} /> },
    { label: 'Staff Accounts', to: paths.adminStaff, icon: <Users size={15} /> },
    { label: 'Risk Settings', to: paths.adminRiskFormula, icon: <Sliders size={15} /> },
  ],
};

const roleLabels: Record<Role, string> = {
  student: 'Student',
  advisor: 'Academic Advisor',
  admin: 'Administrator',
};


export interface ShellProps {
  role: Role;
  onLogout: () => void;
  dark: boolean;
  onToggleDark: () => void;
  children: React.ReactNode;
}

export function Shell({ role, onLogout, dark, onToggleDark, children }: ShellProps) {
  const { pathname } = useLocation();
  // Phones get a full-screen menu that starts closed; tablets and desktops keep the side menu
  const isPhone = useMediaQuery('(max-width: 767px)');
  const [desktopMenuOpen, setDesktopMenuOpen] = useState(true);
  const [phoneMenuOpen, setPhoneMenuOpen] = useState(false);
  const sidebarOpen = isPhone ? phoneMenuOpen : desktopMenuOpen;
  const setSidebarOpen = isPhone ? setPhoneMenuOpen : setDesktopMenuOpen;

  const [profileOpen, setProfileOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  // Any change of page (menu, logo, Settings, browser Back) closes the phone menu and the profile menu.
  // Adjusted while rendering, as React recommends for state that follows a changing value.
  const [menuPathname, setMenuPathname] = useState(pathname);
  if (menuPathname !== pathname) {
    setMenuPathname(pathname);
    setPhoneMenuOpen(false);
    setProfileOpen(false);
  }

  // Every page opens at its top, not at the scroll position of the previous one
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [pathname]);
  const { user, logout } = useAuth();

  // Unread alerts badge for students and advisors: on page change, after alerts are read, and every 2 minutes
  const hasAlerts = role === 'student' || role === 'advisor';
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    if (!hasAlerts) return;
    let cancelled = false;
    const refresh = () => {
      alertService.unreadCount().then(n => { if (!cancelled) setUnread(n); }).catch(() => { /* only a badge */ });
    };
    refresh();
    window.addEventListener(ALERTS_CHANGED, refresh);
    const timer = window.setInterval(refresh, 120_000);
    return () => {
      cancelled = true;
      window.removeEventListener(ALERTS_CHANGED, refresh);
      window.clearInterval(timer);
    };
  }, [hasAlerts, pathname]);

  const navItems = navByRole[role];
  const userName = user?.fullName || user?.username || roleLabels[role];
  const initials = userName
    .split(' ')
    .filter(Boolean)
    .map(n => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleLogout = async () => {
    try {
      await logout();
    } catch (err) {
      console.error('Logout error:', err);
    }
    onLogout();
  };

  return (
    <div className="flex flex-col h-screen bg-bg text-fg">
      {/* Header */}
      <header className="flex items-center justify-between h-12 px-3 md:px-4 bg-header border-b border-border fixed top-0 left-0 right-0 z-[100]">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="bg-transparent border-0 text-fg-muted cursor-pointer p-1 flex hover:text-fg transition-colors"
            title={sidebarOpen ? 'Close menu' : 'Open menu'}
          >
            {sidebarOpen ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}
          </button>
          <Link to={homePath(role)} className="flex items-center gap-2.5 min-w-0 no-underline">
            <img
              src="/favicon.svg"
              alt="SPMS Logo"
              className="w-[18px] h-[18px] mr-0.5 block shrink-0"
            />
            <span className="hidden md:inline font-semibold text-sm tracking-wide text-fg truncate">
              Smart Student Performance Monitoring System
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-2">
          {/* Theme toggle */}
          <button
            onClick={onToggleDark}
            title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="bg-transparent border border-border rounded-[3px] text-fg-muted cursor-pointer p-1 flex items-center hover:text-fg hover:bg-surface-muted transition-colors"
          >
            {dark ? <Sun size={14} /> : <Moon size={14} />}
          </button>

          {/* Profile menu */}
          <div className="relative">
            <button
              onClick={() => setProfileOpen(o => !o)}
              className="flex items-center gap-1.5 bg-transparent rounded-[3px] cursor-pointer px-2 py-1 text-fg hover:bg-surface-muted transition-colors"
            >
              <span className="w-[22px] h-[22px] rounded-full bg-accent text-accent-fg flex items-center justify-center text-[10px] font-semibold shrink-0">
                {initials}
              </span>
              <div className="hidden md:block text-left">
                <div className="text-xs font-medium text-fg">{userName}</div>
                <div className="text-[10px] text-fg-muted">{roleLabels[role]}</div>
              </div>
              <ChevronDown size={12} className="text-fg-muted" />
            </button>

            {profileOpen && (
              <>
                <div className="fixed inset-0 z-[150]" onClick={() => setProfileOpen(false)} />
                <div className="absolute right-0 top-full mt-1 bg-surface border border-border rounded-[3px] z-[200] min-w-[180px] shadow-md py-1">
                  {/* The header hides the name on phones, so show it here */}
                  <div className="md:hidden px-3 py-2 border-b border-border mb-1">
                    <div className="text-xs font-medium text-fg">{userName}</div>
                    <div className="text-[10px] text-fg-muted">{roleLabels[role]}</div>
                  </div>
                  <Link
                    to={paths.settings}
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2 w-full px-3 py-2 text-fg no-underline text-[13px] hover:bg-surface-muted transition-colors"
                  >
                    <Settings size={13} /> Settings
                  </Link>
                  <div className="h-px bg-border my-1" />
                  <button
                    onClick={handleLogout}
                    className="flex items-center gap-2 w-full px-3 py-2 bg-transparent border-0 text-risk-high cursor-pointer text-[13px] font-inherit hover:bg-risk-high/10 transition-colors"
                  >
                    <LogOut size={13} /> Log out
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Body */}
      <div className="flex flex-1 mt-12 overflow-hidden">
        {/* Sidebar: full screen on phones, a 216px column from tablets up */}
        {sidebarOpen && (
          <aside className="w-full md:w-[216px] shrink-0 bg-sidebar md:border-r border-border flex flex-col overflow-y-auto fixed left-0 right-0 md:right-auto top-12 bottom-0 z-50">
            <nav className="py-2 flex-1">
              {navItems.map(item => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setPhoneMenuOpen(false)}
                  className={({ isActive }) => cn(
                    'flex items-center gap-2.5 w-full px-4 md:px-3.5 py-3 md:py-1.5 border-l-2 no-underline text-sm md:text-[13px] transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent',
                    isActive
                      ? 'bg-surface-muted border-l-accent text-fg font-medium'
                      : 'border-l-transparent text-fg-muted font-normal hover:bg-surface-muted hover:text-fg'
                  )}
                >
                  {({ isActive }) => (
                    <>
                      <span className={isActive ? 'opacity-100' : 'opacity-65'}>{item.icon}</span>
                      {item.label}
                      {item.badge && unread > 0 && (
                        <span
                          className="ml-auto min-w-[18px] px-1.5 py-px rounded-full bg-risk-high text-white text-[10px] font-semibold text-center leading-4"
                          aria-label={`${unread} unread alerts`}
                        >
                          {unread > 99 ? '99+' : unread}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </nav>
          </aside>
        )}

        {/* Main content */}
        <main
          ref={mainRef}
          className={cn(
            'flex-1 min-w-0 overflow-y-auto transition-all',
            sidebarOpen && !isPhone ? 'ml-[216px]' : 'ml-0'
          )}
        >
          <div className="px-4 md:px-8 pt-5 md:pt-7 max-w-[1100px] w-full mx-auto box-border">
            {children}
            {/* Breathing room under the last block of every page */}
            <div aria-hidden className="h-24" />
          </div>
        </main>
      </div>
    </div>
  );
}

export default Shell;
