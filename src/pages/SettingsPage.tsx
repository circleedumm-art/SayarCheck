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
      'Reset local demo data back to the 3 sample ESL tests and starter submissions?'
    );
    if (!confirmed) return;
    resetDemoData();
    toast('Demo data reset to defaults');
  };

  return (
    <AppShell>
      <div className="max-w-3xl">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage your teacher profile, storage mode, and future integrations.
        </p>

        {/* Teacher Profile */}
        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700 font-bold text-xl">
              {user?.displayName?.charAt(0).toUpperCase() || <User className="h-6 w-6" />}
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-base font-bold text-slate-900 truncate">
                {user?.displayName || 'Teacher'}
              </h2>
              <p className="text-sm text-slate-500 truncate">{user?.email}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                {user?.isDemo ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                    <FlaskConical className="h-3 w-3" />
                    Demo Session (localStorage)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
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
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-3">
            Connected Apps
          </h2>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-800 to-indigo-700 text-white shadow-xs">
                  <Link2 className="h-5.5 w-5.5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-slate-900">SayarLog</h3>
                    <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                      <Sparkles className="h-3 w-3" />
                      Phase 4 Ready
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600 max-w-lg leading-relaxed">
                    Optional integration — Connect your SayarLog account to sync exam
                    links and auto-update student scores.
                  </p>
                  <p className="mt-2 text-xs text-slate-400">
                    Submission records already include an optional{' '}
                    <code className="rounded bg-slate-100 px-1 py-0.5 text-slate-600">
                      studentRef
                    </code>{' '}
                    field for seamless syncing.
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled
                className="shrink-0 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-400 cursor-not-allowed"
              >
                Coming in Phase 4
              </button>
            </div>
          </div>
        </section>

        {/* Storage & Environment */}
        <section className="mt-6">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-3">
            Storage Backend
          </h2>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs space-y-4">
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-slate-100 p-2.5 text-slate-600">
                <Database className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-sm font-bold text-slate-900">
                  {firebaseReady && !isDemo
                    ? 'Connected to Cloud Firestore'
                    : 'Running in Local Demo Storage'}
                </h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  {firebaseReady
                    ? 'Firebase environment variables are detected. Authenticated teachers persist tests and submissions directly in Firestore.'
                    : 'Add VITE_FIREBASE_* keys to your .env file to switch from localStorage Demo Mode to Cloud Firestore + Firebase Auth.'}
                </p>
              </div>
            </div>

            {isDemo && (
              <div className="border-t border-slate-100 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-slate-500">
                  Restore the default 3 sample ESL tests and starter submissions.
                </p>
                <button
                  type="button"
                  onClick={handleResetDemo}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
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
