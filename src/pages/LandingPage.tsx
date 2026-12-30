import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Sparkles,
  ClipboardCheck,
  ShieldCheck,
  KeyRound,
  LogIn,
  CheckCircle2,
  Zap,
  BarChart3,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { KanoteCorner, LotusMandala, WovenBorder } from '../components/BurmeseMotifs';
import { useAuth } from '../context/AuthContext';
import {
  PORTAL_STRINGS,
  loadPortalLocale,
  pickText,
  savePortalLocale,
  type PortalLocale,
} from '../i18n/portalStrings';

export function LandingPage() {
  const [code, setCode] = useState('');
  const [showCodeModal, setShowCodeModal] = useState(false);
  const [locale, setLocale] = useState<PortalLocale>(() => loadPortalLocale());
  const { user, enterDemoMode } = useAuth();
  const navigate = useNavigate();

  const handleLocaleChange = (next: PortalLocale) => {
    setLocale(next);
    savePortalLocale(next);
  };

  const handleJoin = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) return;
    navigate(`/t/${encodeURIComponent(cleaned)}`);
  };

  const handleQuickDemo = () => {
    enterDemoMode();
    navigate('/dashboard');
  };

  return (
    <div className="min-h-screen bg-brand-canvas flex flex-col">
      {/* Top Navbar */}
      <header className="glass-header sticky top-0 z-20">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/">
            <Logo size="md" />
          </Link>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowCodeModal(true)}
              className="glass-pill hidden sm:inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold text-[#1E2028] hover:border-[#6E2430]/30 hover:text-[#6E2430] cursor-pointer"
            >
              <KeyRound className="h-4 w-4 text-[#6E2430]" />
              Enter Test Code
            </button>
            <Link
              to={user ? '/dashboard' : '/login'}
              className="btn-brand inline-flex items-center gap-1.5 rounded-full px-4.5 py-2 text-sm font-semibold"
            >
              <LogIn className="h-4 w-4" />
              {user ? 'Open Dashboard' : 'Teacher Login'}
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="relative overflow-hidden">
          <div
            className="pointer-events-none absolute -top-24 left-1/2 -z-10 h-96 w-[780px] -translate-x-1/2 rounded-full opacity-70 blur-3xl"
            style={{
              background:
                'radial-gradient(circle, rgba(168, 50, 62, 0.14) 0%, rgba(218, 204, 182, 0.22) 48%, rgba(245, 241, 232, 0) 75%)',
            }}
          />

          <div className="mx-auto max-w-6xl px-4 pt-10 pb-14 sm:px-6 sm:pt-14 sm:pb-20 lg:px-8">
            <div className="glass-card relative overflow-hidden rounded-[2rem] px-5 py-10 sm:px-10 sm:py-14">
              {/* Subtle Myanmar cultural watermark motifs */}
              <LotusMandala className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 text-[var(--sc-primary)] opacity-[0.07] sm:h-80 sm:w-80" />
              <LotusMandala className="pointer-events-none absolute -bottom-24 -left-20 h-56 w-56 text-[var(--sc-complement)] opacity-[0.06] sm:h-72 sm:w-72" />
              <KanoteCorner className="pointer-events-none absolute left-3 top-3 h-16 w-16 text-[var(--sc-primary)] opacity-[0.16] sm:h-24 sm:w-24" />
              <KanoteCorner className="pointer-events-none absolute right-3 top-3 h-16 w-16 -scale-x-100 text-[var(--sc-primary)] opacity-[0.16] sm:h-24 sm:w-24" />
              <KanoteCorner className="pointer-events-none absolute bottom-3 left-3 h-16 w-16 -scale-y-100 text-[var(--sc-primary)] opacity-[0.16] sm:h-24 sm:w-24" />
              <KanoteCorner className="pointer-events-none absolute bottom-3 right-3 h-16 w-16 -scale-100 text-[var(--sc-primary)] opacity-[0.16] sm:h-24 sm:w-24" />

            <div className="relative mx-auto max-w-3xl text-center animate-fade-in-up">
              <div className="glass-pill inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold text-[#6E2430] mb-6 border-[#6E2430]/20">
                <Zap className="h-3.5 w-3.5 text-[#A8323E]" />
                Zero student accounts required
              </div>

              <h1 className="text-4xl font-extrabold tracking-tight text-[#1E2028] sm:text-5xl lg:text-6xl leading-[1.08]">
                Create tests. Share a link.{' '}
                <span className="text-brand-gradient">
                  Grade with clarity.
                </span>
              </h1>

              <p className="mx-auto mt-6 max-w-2xl text-base sm:text-lg text-[#575B66] leading-relaxed">
                SayarCheck is the standalone exam portal for modern teachers. Switch
                effortlessly between playful Quizzes, calm Assessments, and hardened
                timed Exams — all from one refined bilingual workspace.
              </p>

              {/* Primary CTA Actions */}
              <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3.5">
                <Link
                  to={user ? '/dashboard' : '/login'}
                  className="btn-brand w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold"
                >
                  Teacher Login
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => setShowCodeModal(true)}
                  className="glass-pill w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold text-[#1E2028] hover:border-[#6E2430]/35 hover:text-[#6E2430] cursor-pointer"
                >
                  <KeyRound className="h-4 w-4 text-[#6E2430]" />
                  Enter a Test Code
                </button>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-[#575B66]">
                <button
                  type="button"
                  onClick={handleQuickDemo}
                  className="font-semibold text-[#6E2430] hover:text-[#A8323E] underline underline-offset-4 cursor-pointer"
                >
                  Try Teacher Demo immediately
                </button>
                <span className="text-[#DACCB6]">•</span>
                <span>
                  Sample codes:{' '}
                  <Link
                    to="/t/TRV101"
                    className="font-mono font-semibold text-[#C86D2D] hover:underline"
                  >
                    TRV101
                  </Link>
                  ,{' '}
                  <Link
                    to="/t/RDG204"
                    className="font-mono font-semibold text-[#2D6A6E] hover:underline"
                  >
                    RDG204
                  </Link>
                  ,{' '}
                  <Link
                    to="/t/EXM509"
                    className="font-mono font-semibold text-[#261C21] hover:underline"
                  >
                    EXM509
                  </Link>
                  ,{' '}
                  <Link
                    to="/t/SKL305"
                    className="font-mono font-semibold text-[#6E2430] hover:underline"
                  >
                    SKL305
                  </Link>
                </span>
              </div>
            </div>
            <WovenBorder className="pointer-events-none relative mx-auto mt-9 h-4 w-full max-w-xl text-[var(--sc-primary)] opacity-20" />
            </div>

            {/* Inline Quick Code Modal */}
            {showCodeModal && (
              <div
                className="fixed inset-0 z-40 flex items-center justify-center bg-[#1E2028]/40 backdrop-blur-xs p-4"
                onClick={() => setShowCodeModal(false)}
              >
                <div
                  className="glass-card w-full max-w-md rounded-3xl p-6 shadow-2xl animate-pop-in bg-[#FFFCF6]/92"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <LanguageSwitcher
                      locale={locale}
                      onChange={handleLocaleChange}
                      compact
                    />
                    <button
                      type="button"
                      onClick={() => setShowCodeModal(false)}
                      lang={locale === 'my' ? 'my' : 'en'}
                      className="rounded-full px-3 py-1 text-xs font-medium text-[#575B66] hover:bg-[#1E2028]/6 hover:text-[#1E2028] cursor-pointer"
                    >
                      {pickText(PORTAL_STRINGS.codeModal.close, locale)}
                    </button>
                  </div>

                  <div>
                    <h2
                      lang={locale === 'my' ? 'my' : 'en'}
                      className="text-lg font-bold text-[#1E2028]"
                    >
                      {pickText(PORTAL_STRINGS.codeModal.title, locale)}
                    </h2>
                    {locale === 'both' && (
                      <p lang="my" className="font-my text-sm font-medium text-[#575B66]">
                        {PORTAL_STRINGS.codeModal.title.my}
                      </p>
                    )}
                    <p
                      lang={locale === 'my' ? 'my' : 'en'}
                      className="mt-1 text-sm text-[#575B66]"
                    >
                      {pickText(PORTAL_STRINGS.codeModal.subtitle, locale)}
                    </p>
                    {locale === 'both' && (
                      <p lang="my" className="font-my mt-0.5 text-xs text-[#575B66]/80">
                        {PORTAL_STRINGS.codeModal.subtitle.my}
                      </p>
                    )}
                  </div>

                  <form onSubmit={handleJoin} className="mt-5 space-y-4">
                    <input
                      autoFocus
                      type="text"
                      value={code}
                      onChange={(e) => setCode(e.target.value.toUpperCase())}
                      placeholder={pickText(
                        PORTAL_STRINGS.codeModal.placeholder,
                        locale
                      )}
                      maxLength={10}
                      className="input-glass w-full rounded-2xl px-4 py-3 text-center font-mono text-lg font-bold tracking-widest uppercase placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:normal-case placeholder:tracking-normal"
                    />
                    <div className="flex flex-wrap gap-2 justify-center">
                      {['TRV101', 'RDG204', 'EXM509', 'SKL305'].map((sample) => (
                        <button
                          key={sample}
                          type="button"
                          onClick={() => setCode(sample)}
                          className="glass-pill rounded-full px-3 py-1 font-mono text-xs font-semibold text-[#575B66] hover:border-[#A8323E]/40 hover:text-[#6E2430] cursor-pointer"
                        >
                          {sample}
                        </button>
                      ))}
                    </div>
                    <button
                      type="submit"
                      disabled={!code.trim()}
                      lang={locale === 'my' ? 'my' : 'en'}
                      className="btn-brand w-full rounded-2xl py-3 text-sm font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {pickText(PORTAL_STRINGS.codeModal.openButton, locale)}
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* Three Adaptive Mode Showcase */}
            <div className="mt-12 grid gap-5 md:grid-cols-3">
              <div className="glass-card spring-card animate-stagger-in group rounded-3xl p-6 hover:-translate-y-1 hover:shadow-xl" style={{ ['--stagger' as string]: 0 }}>
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F6E6D4] text-[#C86D2D] ring-1 ring-[#C86D2D]/20">
                  <Sparkles className="h-5.5 w-5.5" />
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <h3 className="text-lg font-bold text-[#1E2028]">Quiz Mode</h3>
                  <span className="rounded-full bg-[#F6E6D4] px-2.5 py-0.5 text-[11px] font-semibold text-[#9A4E1A]">
                    Playful
                  </span>
                </div>
                <p className="mt-2 text-sm text-[#575B66] leading-relaxed">
                  Warm amber-coral cards, instant right/wrong feedback, and a
                  celebration burst when students finish.
                </p>
                <Link
                  to="/t/TRV101"
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#C86D2D] hover:text-[#9A4E1A]"
                >
                  Preview TRV101 <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="glass-card spring-card animate-stagger-in group rounded-3xl p-6 hover:-translate-y-1 hover:shadow-xl" style={{ ['--stagger' as string]: 1 }}>
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#DCECEF] text-[#2D6A6E] ring-1 ring-[#2D6A6E]/20">
                  <ClipboardCheck className="h-5.5 w-5.5" />
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <h3 className="text-lg font-bold text-[#1E2028]">Assessment Mode</h3>
                  <span className="rounded-full bg-[#DCECEF] px-2.5 py-0.5 text-[11px] font-semibold text-[#235457]">
                    Diagnostic
                  </span>
                </div>
                <p className="mt-2 text-sm text-[#575B66] leading-relaxed">
                  Calm slate-teal design with skill progress tracking, listening audio,
                  interactive matching, and bilingual passages.
                </p>
                <Link
                  to="/t/RDG204"
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#2D6A6E] hover:text-[#1D474A]"
                >
                  Preview RDG204 <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="glass-card-exam spring-card animate-stagger-in group rounded-3xl p-6 hover:-translate-y-1 hover:shadow-xl" style={{ ['--stagger' as string]: 2 }}>
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#261C21] text-[#F5F1E8] ring-1 ring-[#6E2430]/50">
                  <ShieldCheck className="h-5.5 w-5.5" />
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <h3 className="text-lg font-bold text-[#1E2028]">Exam Mode</h3>
                  <span className="rounded-full bg-[#261C21] px-2.5 py-0.5 text-[11px] font-semibold text-[#F5F1E8]">
                    Hardened
                  </span>
                </div>
                <p className="mt-2 text-sm text-[#575B66] leading-relaxed">
                  Distraction-free fullscreen gate, tab-switch logging, copy-paste
                  guards, flag-for-review, and printable integrity reports.
                </p>
                <Link
                  to="/t/EXM509"
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#6E2430] hover:text-[#A8323E]"
                >
                  Preview EXM509 <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            {/* Trust strip */}
            <div className="mt-14 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm text-[#575B66]">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#2D6A6E]" />
                10 question types + audio & speaking
              </span>
              <span className="inline-flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-[#6E2430]" />
                CEFR readiness & integrity tracking
              </span>
              <span className="inline-flex items-center gap-2">
                <Zap className="h-4 w-4 text-[#C86D2D]" />
                Bilingual EN / မြန်မာ / Both portal
              </span>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#1E2028]/8 bg-[#F5F1E8]/70 backdrop-blur-md py-6">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-2 px-4 sm:px-6 lg:px-8 text-xs text-[#575B66]">
          <p>© {new Date().getFullYear()} SayarCheck. Built for focused teaching & fair testing.</p>
          <p>Phase 3 · Logo-Driven Glass UI & Exam Hardening</p>
        </div>
      </footer>
    </div>
  );
}
