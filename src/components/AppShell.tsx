import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Plus,
  Settings,
  LogOut,
  ExternalLink,
  FlaskConical,
} from 'lucide-react';
import { Logo } from './Logo';
import { useAuth } from '../context/AuthContext';

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { user, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/builder/new', label: 'Create Test', icon: Plus },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  const isActive = (path: string) => {
    if (path === '/dashboard') {
      return location.pathname === '/dashboard' || location.pathname.startsWith('/results');
    }
    if (path === '/builder/new') {
      return location.pathname.startsWith('/builder');
    }
    return location.pathname.startsWith(path);
  };

  return (
    <div className="min-h-screen bg-brand-canvas flex flex-col">
      <header className="glass-header sticky top-0 z-30 no-print">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8 gap-4">
          <div className="flex items-center gap-6">
            <Link to="/dashboard" className="shrink-0">
              <Logo size="md" />
            </Link>
            <nav className="hidden md:flex items-center gap-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-semibold ${
                      active
                        ? 'bg-brand-gradient text-white shadow-sm'
                        : 'text-[#575B66] hover:bg-[#1E2028]/6 hover:text-[#1E2028]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {user?.isDemo && (
              <span className="glass-pill hidden sm:inline-flex items-center gap-1.5 rounded-full border-[#C86D2D]/30 bg-[#F6E6D4]/80 px-3 py-1 text-xs font-semibold text-[#9A4E1A]">
                <FlaskConical className="h-3.5 w-3.5" />
                Demo Mode
              </span>
            )}
            <Link
              to="/t/TRV101"
              target="_blank"
              className="glass-pill hidden lg:inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-[#575B66] hover:text-[#6E2430] hover:border-[#6E2430]/25"
            >
              Student Portal
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <div className="flex items-center gap-2.5 border-l border-[#1E2028]/10 pl-3">
              <div className="hidden sm:flex flex-col items-end leading-tight">
                <span className="text-xs font-semibold text-[#1E2028] max-w-[140px] truncate">
                  {user?.displayName || 'Teacher'}
                </span>
                <span className="text-[11px] text-[#575B66] max-w-[140px] truncate">
                  {user?.email}
                </span>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="glass-pill inline-flex h-9 w-9 items-center justify-center rounded-full text-[#575B66] hover:bg-[#A8323E]/10 hover:border-[#A8323E]/30 hover:text-[#6E2430] cursor-pointer"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Mobile sub-nav */}
        <div className="flex md:hidden items-center gap-1.5 overflow-x-auto border-t border-[#1E2028]/6 px-3 py-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
                  active
                    ? 'bg-brand-gradient text-white shadow-xs'
                    : 'text-[#575B66] hover:bg-[#1E2028]/6'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </Link>
            );
          })}
          {user?.isDemo && (
            <span className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full border border-[#C86D2D]/30 bg-[#F6E6D4]/85 px-2.5 py-0.5 text-[11px] font-semibold text-[#9A4E1A]">
              <FlaskConical className="h-3 w-3" />
              Demo
            </span>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {children}
      </main>
    </div>
  );
}
