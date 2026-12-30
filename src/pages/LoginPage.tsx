import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Mail,
  Lock,
  User,
  FlaskConical,
  AlertCircle,
  Loader2,
  ArrowLeft,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function LoginPage() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    firebaseReady,
    enterDemoMode,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
  } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || '/dashboard';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'signin') {
        await signInWithEmail(email, password);
      } else {
        await signUpWithEmail(name, email, password);
      }
      toast(mode === 'signin' ? 'Welcome back!' : 'Account created!');
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await signInWithGoogle();
      toast('Signed in with Google');
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = () => {
    enterDemoMode();
    toast('Entered Demo Mode with sample ESL tests', 'info');
    navigate('/dashboard', { replace: true });
  };

  return (
    <div className="min-h-screen bg-brand-canvas flex flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-md animate-fade-in-up">
        <div className="mb-6 flex items-center justify-between">
          <Link to="/">
            <Logo size="md" />
          </Link>
          <Link
            to="/"
            className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-[#575B66] hover:text-[#1E2028]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Home
          </Link>
        </div>

        <div className="glass-card rounded-3xl p-6 sm:p-8">
          <div className="mb-6">
            <h1 className="text-2xl font-bold tracking-tight text-[#1E2028]">
              {mode === 'signin' ? 'Teacher Sign In' : 'Create Teacher Account'}
            </h1>
            <p className="mt-1.5 text-sm text-[#575B66]">
              Manage your tests, share links, and review student submissions.
            </p>
          </div>

          {/* Demo Mode CTA Banner */}
          <div className="mb-6 rounded-2xl border border-[#C86D2D]/25 bg-[#F6E6D4]/65 p-4 backdrop-blur-sm">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 rounded-xl bg-[#C86D2D]/15 p-2 text-[#9A4E1A]">
                <FlaskConical className="h-4 w-4" />
              </div>
              <div className="flex-1">
                <p className="text-xs font-bold text-[#6E3610]">
                  {firebaseReady
                    ? 'Want to explore before signing up?'
                    : 'Local Demo Mode Ready'}
                </p>
                <p className="mt-0.5 text-xs text-[#85461B]/90 leading-relaxed">
                  {firebaseReady
                    ? 'Test every feature immediately using pre-loaded sample ESL tests.'
                    : 'Firebase keys are not set yet. Continue in Demo Mode using browser storage.'}
                </p>
                <button
                  type="button"
                  onClick={handleDemo}
                  className="mt-3 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#C86D2D] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#AE5B21] cursor-pointer"
                >
                  <FlaskConical className="h-3.5 w-3.5" />
                  Continue in Demo Mode
                </button>
              </div>
            </div>
          </div>

          <div className="relative mb-5">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[#1E2028]/10" />
            </div>
            <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
              <span className="rounded-full bg-[#FFFCF6]/90 px-3 py-0.5 text-[#575B66] font-semibold">
                Or with Firebase Auth
              </span>
            </div>
          </div>

          {error && (
            <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-[#A8323E]/30 bg-[#A8323E]/8 p-3 text-xs text-[#6E2430]">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-semibold text-[#1E2028] mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#575B66]/70" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Sayar Lin"
                    className="input-glass w-full rounded-xl py-2.5 pl-9 pr-3 text-sm"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#1E2028] mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#575B66]/70" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@school.edu"
                  className="input-glass w-full rounded-xl py-2.5 pl-9 pr-3 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E2028] mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#575B66]/70" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="input-glass w-full rounded-xl py-2.5 pl-9 pr-3 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-brand w-full inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold disabled:opacity-60 cursor-pointer"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === 'signin' ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          <button
            type="button"
            onClick={handleGoogle}
            disabled={submitting}
            className="mt-3 w-full inline-flex items-center justify-center gap-2.5 rounded-xl border border-[#1E2028]/14 bg-[#FFFCF6]/85 py-2.5 text-sm font-semibold text-[#1E2028] hover:bg-white disabled:opacity-60 cursor-pointer"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            Continue with Google
          </button>

          <p className="mt-5 text-center text-xs text-[#575B66]">
            {mode === 'signin' ? "Don't have an account?" : 'Already have an account?'}{' '}
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'signin' ? 'signup' : 'signin');
                setError(null);
              }}
              className="font-semibold text-[#6E2430] hover:text-[#A8323E] cursor-pointer"
            >
              {mode === 'signin' ? 'Sign up' : 'Sign in'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
