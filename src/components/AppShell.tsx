import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Plus,
  Settings,
  LogOut,
  ExternalLink,
  FlaskConical,
  Sun,
  Moon,
  Eye,
  Monitor,
} from 'lucide-react';
import { Logo } from './Logo';
import { useAuth } from '../context/AuthContext';
import { THEMES, useTheme } from '../context/ThemeContext';
import { getTeacherHonorific } from '../utils/honorific';

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { user, signOut } = useAuth();
  const { theme, colorMode, isDark, toggleColorMode } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  const handleQuickMoodToggle = () => {
    toggleColorMode();
  };

  const activeThemeName = THEMES.find((t) => t.id === theme)?.name ?? 'Theme';
  const modeLabel =
    colorMode === 'system' ? 'System' : isDark ? 'Dark' : 'Light';
  const nextModeLabel = isDark ? 'Light' : 'Dark';
  const honorific = getTeacherHonorific(user?.gender);

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', shortLabel: 'Dashboard', icon: LayoutDashboard },
    { to: '/builder/new', label: 'New Test', shortLabel: 'New Test', icon: Plus },
    { to: '/settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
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

  // Detect if user has a quick student preview link available from the current route
  const isResultsOrBuilder =
    location.pathname.startsWith('/results') || location.pathname.startsWith('/builder');

  return (
    <div className="relative min-h-screen bg-brand-canvas flex flex-col">
      {/* Minimal Floating Top Navigation */}
      <header className="sticky top-0 z-30 no-print px-3 pt-3 sm:px-6 lg:px-8">
        <div className="glass-card mx-auto flex h-14 sm:h-15 max-w-7xl items-center justify-between rounded-2xl sm:rounded-full px-3.5 sm:px-5 gap-3">
          <div className="flex items-center gap-5 min-w-0">
            <Link
              to="/dashboard"
              className="shrink-0 spring-press rounded-full"
              aria-label="SayarCheck dashboard"
            >
              <Logo size="md" />
            </Link>

            <nav className="hidden lg:flex items-center gap-1.5" aria-label="Primary">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    aria-current={active ? 'page' : undefined}
                    className={`island-pill-spring inline-flex min-h-10 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold active:scale-[0.96] ${
                      active
                        ? 'bg-brand-gradient text-white shadow-md ring-1 ring-black/5'
                        : 'sc-muted hover:bg-[var(--sc-surface-tint)] hover:text-[var(--sc-ink)]'
                    }`}
                  >
                    <Icon
                      className="h-4 w-4 shrink-0"
                      strokeWidth={active ? 2.35 : 2}
                    />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {user?.isDemo && (
              <span
                style={{
                  backgroundColor: 'var(--sc-quiz-soft)',
                  color: 'var(--sc-quiz-ink)',
                  borderColor: 'color-mix(in srgb, var(--sc-quiz) 28%, transparent)',
                }}
                className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold"
              >
                <FlaskConical className="h-3 w-3 shrink-0" />
                <span className="hidden sm:inline">Demo Mode</span>
                <span className="sm:hidden">Demo</span>
              </span>
            )}

            <button
              type="button"
              onClick={handleQuickMoodToggle}
              className="glass-pill spring-press inline-flex h-10 w-10 items-center justify-center rounded-full sc-muted hover:text-[var(--sc-primary)] cursor-pointer"
              title={`Switch to ${nextModeLabel} mode · ${activeThemeName} (${modeLabel})`}
              aria-label={`Switch to ${nextModeLabel} mode. Current: ${activeThemeName}, ${modeLabel} appearance.`}
              aria-pressed={isDark}
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <Link
              to="/t/TRV101"
              target="_blank"
              className="glass-pill spring-press hidden xl:inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold sc-muted hover:text-[var(--sc-primary)]"
            >
              Student View
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>

            <div className="flex items-center gap-2.5 border-l pl-2.5 sm:pl-3" style={{ borderColor: 'var(--sc-border)' }}>
              <div className="hidden sm:flex flex-col items-end leading-tight">
                <span className="text-xs font-semibold sc-ink max-w-[150px] truncate">
                  {honorific.en}
                  {user?.displayName ? ` · ${user.displayName}` : ''}
                </span>
                <span className="text-[11px] sc-muted max-w-[150px] truncate">
                  {user?.email}
                </span>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="glass-pill spring-press inline-flex h-10 w-10 items-center justify-center rounded-full sc-muted hover:text-[var(--sc-accent)] cursor-pointer"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content with bottom safe padding for the Dynamic Island on mobile/tablet */}
      <main className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-island-safe sm:px-6 sm:pt-7 lg:px-8 lg:pb-12">
        {children}
      </main>

      {/* Floating Dynamic Island Bottom Navigation (Mobile & Tablet) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-island-safe left-1/2 -translate-x-1/2 z-40 no-print"
      >
        <div className="dynamic-island inline-flex items-center gap-1.5 rounded-full p-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={`island-pill-spring inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full active:scale-[0.94] whitespace-nowrap ${
                  active
                    ? 'bg-brand-gradient px-4 py-2.5 text-white shadow-md ring-1 ring-white/20'
                    : 'px-3.5 py-2.5 text-[var(--sc-island-muted)] hover:text-[var(--sc-island-ink)] hover:bg-white/10'
                }`}
              >
                <Icon className="h-4.5 w-4.5 shrink-0" strokeWidth={active ? 2.4 : 2} />
                {active && (
                  <span className="text-xs font-semibold tracking-tight animate-pop-in">
                    {item.shortLabel}
                  </span>
                )}
              </Link>
            );
          })}

          <button
            type="button"
            onClick={handleQuickMoodToggle}
            title={`Switch to ${nextModeLabel} mode`}
            aria-label={`Switch to ${nextModeLabel} mode. Current: ${modeLabel} appearance.`}
            aria-pressed={isDark}
            className="island-pill-spring inline-flex min-h-11 min-w-11 items-center justify-center rounded-full p-3 text-[var(--sc-island-muted)] hover:text-[var(--sc-island-ink)] hover:bg-white/10 active:scale-[0.94]"
          >
            {isDark ? (
              <Sun className="h-4.5 w-4.5 shrink-0" />
            ) : colorMode === 'system' ? (
              <Monitor className="h-4.5 w-4.5 shrink-0" />
            ) : (
              <Moon className="h-4.5 w-4.5 shrink-0" />
            )}
          </button>

          <span
            className="mx-0.5 h-5 w-px bg-white/15 shrink-0"
            aria-hidden="true"
          />

          <Link
            to="/t/TRV101?preview=1"
            target="_blank"
            title={isResultsOrBuilder ? 'Preview Student View' : 'Open Student View'}
            aria-label="Open Student View"
            className="island-pill-spring inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-3 py-3 text-[var(--sc-island-muted)] hover:text-[var(--sc-island-ink)] hover:bg-white/10 active:scale-[0.94]"
          >
            <Eye className="h-4.5 w-4.5 shrink-0" />
          </Link>
        </div>
      </nav>
    </div>
  );
}
