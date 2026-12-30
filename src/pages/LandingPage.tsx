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
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/">
            <Logo size="md" />
          </Link>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowCodeModal(true)}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50 cursor-pointer"
            >
              <KeyRound className="h-4 w-4 text-slate-500" />
              Enter Test Code
            </button>
            <Link
              to={user ? '/dashboard' : '/login'}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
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
            className="pointer-events-none absolute inset-0 -z-10"
            style={{
              background:
                'radial-gradient(60% 50% at 50% 0%, rgba(99, 102, 241, 0.12) 0%, rgba(248, 250, 252, 0) 100%)',
            }}
          />

          <div className="mx-auto max-w-6xl px-4 pt-16 pb-14 sm:px-6 sm:pt-24 sm:pb-20 lg:px-8">
            <div className="mx-auto max-w-3xl text-center animate-fade-in-up">
              <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50/80 px-3.5 py-1 text-xs font-semibold text-indigo-700 mb-6">
                <Zap className="h-3.5 w-3.5" />
                Zero student accounts required
              </div>

              <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl leading-[1.1]">
                Create tests. Share a link.{' '}
                <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
                  Grade with clarity.
                </span>
              </h1>

              <p className="mx-auto mt-6 max-w-2xl text-base sm:text-lg text-slate-600 leading-relaxed">
                SayarCheck is the standalone exam portal for modern teachers. Switch
                effortlessly between playful Quizzes, calm Assessments, and focused
                timed Exams — all from one clean workspace.
              </p>

              {/* Primary CTA Actions */}
              <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3.5">
                <Link
                  to={user ? '/dashboard' : '/login'}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-md shadow-indigo-600/20 hover:bg-indigo-700"
                >
                  Teacher Login
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => setShowCodeModal(true)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 shadow-sm hover:border-slate-300 hover:bg-slate-50 cursor-pointer"
                >
                  <KeyRound className="h-4 w-4 text-indigo-600" />
                  Enter a Test Code
                </button>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-slate-500">
                <button
                  type="button"
                  onClick={handleQuickDemo}
                  className="font-semibold text-indigo-600 hover:text-indigo-700 underline underline-offset-4 cursor-pointer"
                >
                  Try Teacher Demo immediately
                </button>
                <span className="text-slate-300">•</span>
                <span>
                  Sample codes:{' '}
                  <Link
                    to="/t/TRV101"
                    className="font-mono font-semibold text-amber-700 hover:underline"
                  >
                    TRV101
                  </Link>
                  ,{' '}
                  <Link
                    to="/t/RDG204"
                    className="font-mono font-semibold text-teal-700 hover:underline"
                  >
                    RDG204
                  </Link>
                  ,{' '}
                  <Link
                    to="/t/EXM509"
                    className="font-mono font-semibold text-slate-800 hover:underline"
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

            {/* Inline Quick Code Card */}
            {showCodeModal && (
              <div
                className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4"
                onClick={() => setShowCodeModal(false)}
              >
                <div
                  className="w-full max-w-md rounded-2xl border border-[#F3EFE6] bg-white p-6 shadow-xl animate-pop-in"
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
                      className="rounded-lg px-2 py-1 text-xs font-medium text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                    >
                      {pickText(PORTAL_STRINGS.codeModal.close, locale)}
                    </button>
                  </div>

                  <div>
                    <h2
                      lang={locale === 'my' ? 'my' : 'en'}
                      className="text-lg font-bold text-slate-900"
                    >
                      {pickText(PORTAL_STRINGS.codeModal.title, locale)}
                    </h2>
                    {locale === 'both' && (
                      <p lang="my" className="text-sm font-medium text-slate-500">
                        {PORTAL_STRINGS.codeModal.title.my}
                      </p>
                    )}
                    <p
                      lang={locale === 'my' ? 'my' : 'en'}
                      className="mt-1 text-sm text-slate-500"
                    >
                      {pickText(PORTAL_STRINGS.codeModal.subtitle, locale)}
                    </p>
                    {locale === 'both' && (
                      <p lang="my" className="mt-0.5 text-xs text-slate-400">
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
                      className="w-full rounded-xl border border-slate-300 bg-[#F3EFE6]/40 px-4 py-3 text-center font-mono text-lg font-bold tracking-widest text-slate-900 uppercase placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-400 focus:border-[#6E2430] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#6E2430]/10"
                    />
                    <div className="flex flex-wrap gap-2 justify-center">
                      {['TRV101', 'RDG204', 'EXM509', 'SKL305'].map((sample) => (
                        <button
                          key={sample}
                          type="button"
                          onClick={() => setCode(sample)}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs font-semibold text-slate-600 hover:border-[#A8323E]/40 hover:bg-[#F3EFE6]/60 hover:text-[#6E2430] cursor-pointer"
                        >
                          {sample}
                        </button>
                      ))}
                    </div>
                    <button
                      type="submit"
                      disabled={!code.trim()}
                      lang={locale === 'my' ? 'my' : 'en'}
                      className="w-full rounded-xl bg-brand-gradient py-3 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50 cursor-pointer shadow-sm"
                    >
                      {pickText(PORTAL_STRINGS.codeModal.openButton, locale)}
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* Three Adaptive Mode Showcase */}
            <div className="mt-16 grid gap-5 md:grid-cols-3">
              <div className="group rounded-2xl border border-amber-200/80 bg-gradient-to-b from-amber-50/70 to-white p-6 shadow-xs hover:shadow-md hover:-translate-y-0.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                  <Sparkles className="h-5.5 w-5.5" />
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <h3 className="text-lg font-bold text-slate-900">Quiz Mode</h3>
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                    Playful
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Bright rounded cards, warm accents, instant right/wrong feedback, and a
                  celebration burst when students finish.
                </p>
                <Link
                  to="/t/TRV101"
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 hover:text-amber-800"
                >
                  Preview TRV101 <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="group rounded-2xl border border-teal-200/80 bg-gradient-to-b from-teal-50/60 to-white p-6 shadow-xs hover:shadow-md hover:-translate-y-0.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
                  <ClipboardCheck className="h-5.5 w-5.5" />
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <h3 className="text-lg font-bold text-slate-900">Assessment Mode</h3>
                  <span className="rounded-full bg-teal-100 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                    Diagnostic
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Calm, understated design with skill progress tracking, clear section
                  headers, and structured reading passages.
                </p>
                <Link
                  to="/t/RDG204"
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-800"
                >
                  Preview RDG204 <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="group rounded-2xl border border-slate-300 bg-gradient-to-b from-slate-100/80 to-white p-6 shadow-xs hover:shadow-md hover:-translate-y-0.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white">
                  <ShieldCheck className="h-5.5 w-5.5" />
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <h3 className="text-lg font-bold text-slate-900">Exam Mode</h3>
                  <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                    Focused
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Minimal distraction-free layout with sticky countdown timer, auto-submit,
                  question navigator grid, and essay review.
                </p>
                <Link
                  to="/t/EXM509"
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 hover:text-slate-950"
                >
                  Preview EXM509 <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            {/* Trust strip */}
            <div className="mt-14 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm text-slate-500">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                5 question types + reading passages
              </span>
              <span className="inline-flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-indigo-500" />
                Automatic per-skill breakdown
              </span>
              <span className="inline-flex items-center gap-2">
                <Zap className="h-4 w-4 text-amber-500" />
                Local draft autosave for students
              </span>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200/70 bg-white py-6">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-2 px-4 sm:px-6 lg:px-8 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} SayarCheck. Built for focused teaching & fair testing.</p>
          <p>Phase 1 Core MVP · Standalone Portal</p>
        </div>
      </footer>
    </div>
  );
}
