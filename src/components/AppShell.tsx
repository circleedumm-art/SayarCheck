import { useId, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LayoutGroup, motion } from 'motion/react';
import {
  LayoutDashboard,
  BarChart3,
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
import { SoundTogglePills } from './SoundTogglePills';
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
  const navLayoutId = useId();
  const mobileNavLayoutId = useId();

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
    { to: '/dashboard#results', label: 'Results', shortLabel: 'Results', icon: BarChart3 },
    { to: '/settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
  ];

  const isActive = (path: string) => {
    const isResultsHash =
      location.pathname === '/dashboard' && location.hash === '#results';
    if (path === '/dashboard') {
      return (
        (location.pathname === '/dashboard' && !isResultsHash) ||
        location.pathname.startsWith('/builder') ||
        location.pathname.startsWith('/host')
      );
    }
    if (path === '/dashboard#results') {
      return (
        location.pathname.startsWith('/results') ||
        isResultsHash
      );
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
        <div className="glass-card mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 rounded-2xl px-3 sm:h-15 sm:rounded-full sm:px-5">
          <div className="flex min-w-0 items-center gap-4 lg:gap-5">
            <Link
              to="/dashboard"
              className="shrink-0 spring-press rounded-full"
              aria-label="SayarCheck dashboard"
            >
              <Logo size="md" />
            </Link>

            <LayoutGroup id={navLayoutId}>
              <nav
                className="hidden items-center gap-1 lg:flex"
                aria-label="Primary"
              >
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.to);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      aria-current={active ? 'page' : undefined}
                      className={`relative inline-flex min-h-10 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors active:scale-[0.97] ${
                        active
                          ? 'text-[var(--sc-primary)]'
                          : 'sc-muted hover:bg-[var(--sc-surface-tint)] hover:text-[var(--sc-ink)]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="app-nav-active"
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 rounded-full border border-[var(--sc-border)] bg-[var(--sc-surface-strong)] shadow-xs"
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        />
                      )}
                      <Icon
                        className="relative z-10 h-4 w-4 shrink-0"
                        strokeWidth={active ? 2.35 : 2}
                      />
                      <span className="relative z-10">{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </LayoutGroup>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            {user?.isDemo && (
              <span
                style={{
                  backgroundColor: 'var(--sc-quiz-soft)',
                  color: 'var(--sc-quiz-ink)',
                  borderColor: 'color-mix(in srgb, var(--sc-quiz) 28%, transparent)',
                }}
                className="hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold md:inline-flex"
              >
                <FlaskConical className="h-3 w-3 shrink-0" />
                <span className="hidden sm:inline">Demo Mode</span>
                <span className="sm:hidden">Demo</span>
              </span>
            )}

            <div className="hidden md:block">
              <SoundTogglePills mode={null} compact />
            </div>

            <Link
              to="/builder/new"
              className="btn-brand press-bounce inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold sm:px-4"
              title="Create a new test"
            >
              <Plus className="h-4 w-4 shrink-0" strokeWidth={2.5} />
              <span className="hidden sm:inline">New</span>
            </Link>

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
              className="glass-pill spring-press hidden min-h-10 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold sc-muted hover:text-[var(--sc-primary)] xl:inline-flex"
            >
              Student View
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>

            <div
              className="flex items-center gap-2 border-l pl-2 sm:gap-2.5 sm:pl-3"
              style={{ borderColor: 'var(--sc-border)' }}
            >
              <div className="hidden flex-col items-end leading-tight xl:flex">
                <span className="max-w-[150px] truncate text-xs font-semibold sc-ink">
                  {honorific.en}
                  {user?.displayName ? ` · ${user.displayName}` : ''}
                </span>
                <span className="max-w-[150px] truncate text-[11px] sc-muted">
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
        <div className="dynamic-island inline-flex items-center gap-1 rounded-full p-1.5 shadow-xl">
          <LayoutGroup id={mobileNavLayoutId}>
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  className={`relative inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-full active:scale-[0.94] ${
                    active
                      ? 'px-4 py-2.5 text-white'
                      : 'px-3.5 py-2.5 text-[var(--sc-island-muted)] hover:bg-white/10 hover:text-[var(--sc-island-ink)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="mobile-nav-active"
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-full bg-white/15 ring-1 ring-white/20"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    />
                  )}
                  <Icon
                    className="relative z-10 h-4.5 w-4.5 shrink-0"
                    strokeWidth={active ? 2.4 : 2}
                  />
                  {active && (
                    <motion.span
                      initial={{ opacity: 0, width: 0 }}
                      animate={{ opacity: 1, width: 'auto' }}
                      transition={{ duration: 0.16 }}
                      className="relative z-10 overflow-hidden whitespace-nowrap text-xs font-semibold tracking-tight"
                    >
                      {item.shortLabel}
                    </motion.span>
                  )}
                </Link>
              );
            })}
          </LayoutGroup>

          <button
            type="button"
            onClick={handleQuickMoodToggle}
            title={`Switch to ${nextModeLabel} mode`}
            aria-label={`Switch to ${nextModeLabel} mode. Current: ${modeLabel} appearance.`}
            aria-pressed={isDark}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full p-3 text-[var(--sc-island-muted)] hover:bg-white/10 hover:text-[var(--sc-island-ink)] active:scale-[0.94]"
          >
            {isDark ? (
              <Sun className="h-4.5 w-4.5 shrink-0" />
            ) : colorMode === 'system' ? (
              <Monitor className="h-4.5 w-4.5 shrink-0" />
            ) : (
              <Moon className="h-4.5 w-4.5 shrink-0" />
            )}
          </button>

          <span className="mx-0.5 h-5 w-px shrink-0 bg-white/15" aria-hidden="true" />

          <Link
            to="/t/TRV101?preview=1"
            target="_blank"
            title={isResultsOrBuilder ? 'Preview Student View' : 'Open Student View'}
            aria-label="Open Student View"
            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-3 py-3 text-[var(--sc-island-muted)] hover:bg-white/10 hover:text-[var(--sc-island-ink)] active:scale-[0.94]"
          >
            <Eye className="h-4.5 w-4.5 shrink-0" />
          </Link>
        </div>
      </nav>
    </div>
  );
}
