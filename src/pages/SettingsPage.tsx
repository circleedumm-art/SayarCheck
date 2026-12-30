import {
  User,
  FlaskConical,
  RefreshCcw,
  Link2,
  Database,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { resetDemoData } from '../services/storage';

export function SettingsPage() {
  const { user, firebaseReady, isDemo } = useAuth();
  const { toast } = useToast();

  const handleResetDemo = () => {
    const confirmed = window.confirm(
      'Reset local demo data back to the starter ESL tests and submissions?'
    );
    if (!confirmed) return;
    resetDemoData();
    toast('Demo data reset to defaults');
  };

  return (
    <AppShell>
      <div className="max-w-3xl animate-fade-in-up">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1E2028]">
          Settings
        </h1>
        <p className="mt-1 text-sm text-[#575B66]">
          Manage your teacher profile, storage mode, and future integrations.
        </p>

        {/* Teacher Profile */}
        <section className="glass-card mt-6 rounded-3xl p-6">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-gradient text-white font-bold text-xl shadow-sm">
              {user?.displayName?.charAt(0).toUpperCase() || <User className="h-6 w-6" />}
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-base font-bold text-[#1E2028] truncate">
                {user?.displayName || 'Teacher'}
              </h2>
              <p className="text-sm text-[#575B66] truncate">{user?.email}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                {user?.isDemo ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C86D2D]/30 bg-[#F6E6D4]/85 px-2.5 py-0.5 text-xs font-semibold text-[#9A4E1A]">
                    <FlaskConical className="h-3 w-3" />
                    Demo Session (localStorage)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2D6A6E]/30 bg-[#DCECEF]/85 px-2.5 py-0.5 text-xs font-semibold text-[#235457]">
                    <CheckCircle2 className="h-3 w-3" />
                    Firebase Authenticated
                  </span>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Connected Apps */}
        <section className="mt-6">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#575B66] mb-3 px-1">
            Connected Apps
          </h2>

          <div className="glass-card rounded-3xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-gradient text-white shadow-sm">
                  <Link2 className="h-5.5 w-5.5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-[#1E2028]">SayarLog</h3>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#6E2430]/25 bg-[#6E2430]/8 px-2.5 py-0.5 text-[11px] font-semibold text-[#6E2430]">
                      <Sparkles className="h-3 w-3" />
                      Phase 4 Ready
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-[#575B66] max-w-lg leading-relaxed">
                    Optional integration — Connect your SayarLog account to sync exam
                    links and auto-update student scores.
                  </p>
                  <p className="mt-2 text-xs text-[#575B66]/80">
                    Submission records already include an optional{' '}
                    <code className="rounded bg-[#1E2028]/8 px-1.5 py-0.5 text-[#1E2028]">
                      studentRef
                    </code>{' '}
                    field for seamless syncing.
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled
                className="shrink-0 rounded-full border border-[#1E2028]/12 bg-[#1E2028]/6 px-4 py-2 text-xs font-semibold text-[#575B66] cursor-not-allowed"
              >
                Coming in Phase 4
              </button>
            </div>
          </div>
        </section>

        {/* Storage & Environment */}
        <section className="mt-6">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#575B66] mb-3 px-1">
            Storage Backend
          </h2>
          <div className="glass-card rounded-3xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-[#1E2028]/6 p-2.5 text-[#1E2028]">
                <Database className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-sm font-bold text-[#1E2028]">
                  {firebaseReady && !isDemo
                    ? 'Connected to Cloud Firestore'
                    : 'Running in Local Demo Storage'}
                </h3>
                <p className="mt-1 text-xs text-[#575B66] leading-relaxed">
                  {firebaseReady
                    ? 'Firebase environment variables are detected. Authenticated teachers persist tests and submissions directly in Firestore.'
                    : 'Add VITE_FIREBASE_* keys to your .env file to switch from localStorage Demo Mode to Cloud Firestore + Firebase Auth.'}
                </p>
              </div>
            </div>

            {isDemo && (
              <div className="border-t border-[#1E2028]/8 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-[#575B66]">
                  Restore the default sample ESL tests and starter submissions (including
                  Phase 3 Exam Mode integrity demo data).
                </p>
                <button
                  type="button"
                  onClick={handleResetDemo}
                  className="glass-pill inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-[#1E2028] hover:border-[#6E2430]/30 hover:text-[#6E2430] cursor-pointer shrink-0"
                >
                  <RefreshCcw className="h-3.5 w-3.5" />
                  Reset Demo Data
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
