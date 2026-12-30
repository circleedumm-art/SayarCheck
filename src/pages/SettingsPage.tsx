import { useEffect, useState } from 'react';
import {
  User,
  FlaskConical,
  RefreshCcw,
  Link2,
  Database,
  CheckCircle2,
  Sparkles,
  Palette,
  Eye,
  EyeOff,
  Copy,
  KeyRound,
  Webhook,
  FileJson,
  X,
  Loader2,
  AlertCircle,
  ShieldCheck,
  Sun,
  Moon,
  Monitor,
  Languages,
  Save,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  THEMES,
  useTheme,
  type ColorMode,
  type FestivalPreview,
} from '../context/ThemeContext';
import {
  getIntegrationConfig,
  listSubmissionsForTest,
  listTests,
  resetDemoData,
  saveIntegrationConfig,
} from '../services/storage';
import {
  buildSayarLogExportPayload,
  generateSyncKey,
  type SayarLogExportPayload,
} from '../services/sayarlogSync';
import type {
  IntegrationConfig,
  TeacherGender,
  Test,
} from '../types/sayarcheck';
import {
  formatTeacherGreeting,
  getTeacherHonorific,
} from '../utils/honorific';

function createDefaultIntegrationConfig(): IntegrationConfig {
  return {
    enabled: false,
    syncKey: '',
    syncKeyCreatedAt: '',
    webhookUrl: '',
    autoSyncScores: true,
  };
}

function Toggle({
  checked,
  onChange,
  disabled = false,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-primary)]/35"
      style={{
        backgroundColor: checked
          ? 'var(--sc-primary)'
          : 'color-mix(in srgb, var(--sc-ink) 18%, transparent)',
      }}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
          checked ? 'translate-x-[22px]' : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}

function formatSyncKey(key: string): string {
  if (key.length <= 13) return key;
  return `${key.slice(0, 13)}${'•'.repeat(12)}${key.slice(-4)}`;
}

export function SettingsPage() {
  const { user, firebaseReady, isDemo, updateTeacherProfile } = useAuth();
  const { toast } = useToast();
  const {
    theme,
    setTheme,
    colorMode,
    setColorMode,
    festivalPreview,
    setFestivalPreview,
    motionEnabled,
    setMotionEnabled,
    myanmarNumerals,
    setMyanmarNumerals,
  } = useTheme();

  const colorModeOptions: {
    value: ColorMode;
    label: string;
    hint: string;
    icon: typeof Sun;
  }[] = [
    { value: 'light', label: 'Light', hint: 'Warm daylight', icon: Sun },
    { value: 'dark', label: 'Dark', hint: 'Soft evening', icon: Moon },
    { value: 'system', label: 'System', hint: 'Follow device', icon: Monitor },
  ];

  const festivalOptions: { value: FestivalPreview; label: string }[] = [
    { value: 'auto', label: 'Auto' },
    { value: 'off', label: 'Off' },
    { value: 'thingyan', label: 'Thingyan' },
    { value: 'thadingyut', label: 'Thadingyut' },
    { value: 'sparkles', label: 'Sparkles' },
  ];

  const [config, setConfig] = useState<IntegrationConfig>(
    createDefaultIntegrationConfig
  );
  const [configLoaded, setConfigLoaded] = useState(false);
  const [showSyncKey, setShowSyncKey] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewPayload, setPreviewPayload] =
    useState<SayarLogExportPayload | null>(null);
  const [previewTest, setPreviewTest] = useState<Test | null>(null);

  const [profileName, setProfileName] = useState('');
  const [profileAge, setProfileAge] = useState('');
  const [profileGender, setProfileGender] = useState<TeacherGender>('male');
  const [profileError, setProfileError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (!user) return;
    setProfileName(user.displayName || user.name || '');
    setProfileAge(typeof user.age === 'number' ? String(user.age) : '');
    setProfileGender(user.gender === 'female' ? 'female' : 'male');
  }, [user?.uid, user?.displayName, user?.name, user?.age, user?.gender]);

  const genderOptions: {
    value: TeacherGender;
    label: string;
    en: string;
    my: string;
  }[] = [
    { value: 'male', label: 'Male', en: 'Sayar', my: 'ဆရာ' },
    { value: 'female', label: 'Female', en: 'Sayarma', my: 'ဆရာမ' },
  ];

  const handleSaveProfile = async () => {
    if (!user) return;
    setProfileError(null);

    const trimmedName = profileName.trim();
    if (!trimmedName) {
      setProfileError('Please enter your name.');
      toast('Please enter your name', 'error');
      return;
    }

    const ageText = profileAge.trim();
    let ageValue: number | undefined;
    if (ageText !== '') {
      const parsed = Number(ageText);
      if (!Number.isInteger(parsed) || parsed < 16 || parsed > 100) {
        setProfileError('Age must be a whole number between 16 and 100.');
        toast('Age must be between 16 and 100', 'error');
        return;
      }
      ageValue = parsed;
    }

    setSavingProfile(true);
    try {
      const saved = await updateTeacherProfile({
        displayName: trimmedName,
        age: ageValue,
        gender: profileGender,
      });
      if (saved) {
        setProfileName(saved.displayName);
        setProfileAge(typeof saved.age === 'number' ? String(saved.age) : '');
        setProfileGender(saved.gender === 'female' ? 'female' : 'male');
        toast(`Profile saved — ${formatTeacherGreeting(saved, 'en')}`);
      } else {
        toast('Could not save profile', 'error');
      }
    } catch {
      setProfileError('Could not save your profile. Please try again.');
      toast('Could not save profile', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const previewHonorific = getTeacherHonorific(profileGender);
  const previewProfile = { displayName: profileName, gender: profileGender };
  const previewGreetingEn = formatTeacherGreeting(previewProfile, 'en');
  const previewGreetingMy = formatTeacherGreeting(previewProfile, 'my');

  useEffect(() => {
    if (!user) return;
    let active = true;
    getIntegrationConfig(user.uid, isDemo)
      .then((stored) => {
        if (!active) return;
        if (stored) {
          setConfig({
            ...createDefaultIntegrationConfig(),
            ...stored,
          });
        }
        setConfigLoaded(true);
      })
      .catch(() => {
        if (!active) return;
        setConfigLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [user, isDemo]);

  useEffect(() => {
    if (!showPreview || !user) return;
    let active = true;

    const loadPreview = async () => {
      setPreviewLoading(true);
      setPreviewError(null);
      try {
        const tests = await listTests(user.uid, isDemo);
        if (!active) return;
        if (tests.length === 0) {
          setPreviewTest(null);
          setPreviewPayload(null);
          return;
        }
        const latest = tests[0];
        const submissions = await listSubmissionsForTest(latest.id, isDemo);
        if (!active) return;
        setPreviewTest(latest);
        setPreviewPayload(buildSayarLogExportPayload(latest, submissions));
      } catch {
        if (!active) return;
        setPreviewError('Could not load a preview payload from your saved tests.');
      } finally {
        if (active) setPreviewLoading(false);
      }
    };

    void loadPreview();
    return () => {
      active = false;
    };
  }, [showPreview, user, isDemo]);

  const persistConfig = async (next: IntegrationConfig) => {
    setConfig(next);
    if (!user) return;
    try {
      await saveIntegrationConfig(user.uid, next, isDemo);
    } catch {
      toast('Could not save SayarLog integration settings');
    }
  };

  const handleToggleIntegration = (nextEnabled: boolean) => {
    const next: IntegrationConfig = { ...config, enabled: nextEnabled };
    if (nextEnabled && !next.syncKey) {
      next.syncKey = generateSyncKey();
      next.syncKeyCreatedAt = new Date().toISOString();
      setShowSyncKey(true);
    }
    void persistConfig(next);
    toast(
      nextEnabled
        ? 'SayarLog integration enabled'
        : 'SayarLog integration disabled'
    );
  };

  const handleGenerateSyncKey = () => {
    const next: IntegrationConfig = {
      ...config,
      syncKey: generateSyncKey(),
      syncKeyCreatedAt: new Date().toISOString(),
    };
    void persistConfig(next);
    setShowSyncKey(true);
    toast(
      config.syncKey
        ? 'New SayarLog sync key generated'
        : 'SayarLog sync key generated'
    );
  };

  const handleCopySyncKey = async () => {
    if (!config.syncKey) return;
    try {
      await navigator.clipboard.writeText(config.syncKey);
      toast('SayarLog sync key copied');
    } catch {
      toast('Unable to copy sync key — clipboard access was blocked');
    }
  };

  const handleWebhookChange = (value: string) => {
    setConfig((prev) => ({ ...prev, webhookUrl: value }));
  };

  const handleWebhookBlur = () => {
    const trimmed = config.webhookUrl?.trim();
    if ((trimmed || '') === (config.webhookUrl || '').trim()) {
      void persistConfig({
        ...config,
        webhookUrl: trimmed || undefined,
      });
    }
  };

  const handleCopyPreview = async () => {
    if (!previewPayload) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(previewPayload, null, 2));
      toast('Preview JSON copied');
    } catch {
      toast('Unable to copy JSON — clipboard access was blocked');
    }
  };

  const handleResetDemo = () => {
    const confirmed = window.confirm(
      'Reset local demo data back to the starter ESL tests and submissions?'
    );
    if (!confirmed) return;
    resetDemoData();
    toast('Demo data reset to defaults');
  };

  const syncKeyDisplay = config.syncKey
    ? showSyncKey
      ? config.syncKey
      : formatSyncKey(config.syncKey)
    : '';

  return (
    <AppShell>
      <div className="max-w-4xl animate-fade-in-up">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight sc-ink">
          Settings
        </h1>
        <p className="mt-1 text-sm sc-muted">
          Personalize the workspace, manage your profile, and connect SayarLog.
        </p>

        {/* Appearance */}
        <section className="mt-7">
          <div className="mb-3 flex items-center gap-2 px-1">
            <Palette className="h-4 w-4 text-[var(--sc-primary)]" />
            <h2 className="text-xs font-bold uppercase tracking-wider sc-muted">
              Appearance
            </h2>
          </div>

          <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-5">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold sc-ink">Workspace Theme</h3>
                  <p className="mt-0.5 text-xs sc-muted">
                    Five Myanmar-inspired palettes, each with a Light and Dark variant.
                    Palette and appearance are saved separately — mix and match freely.
                  </p>
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {THEMES.map((item) => {
                  const selected = theme === item.id;
                  const lightSwatches = [
                    item.swatches.light.canvas,
                    item.swatches.light.surface,
                    item.swatches.light.primary,
                    item.swatches.light.accent,
                    item.swatches.light.complement,
                    item.swatches.light.ink,
                  ];
                  const darkSwatches = [
                    item.swatches.dark.canvas,
                    item.swatches.dark.surface,
                    item.swatches.dark.primary,
                    item.swatches.dark.accent,
                    item.swatches.dark.complement,
                    item.swatches.dark.ink,
                  ];
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTheme(item.id)}
                      aria-pressed={selected}
                      className={`spring-card rounded-2xl border p-3.5 text-left cursor-pointer ${
                        selected ? 'ring-2 ring-[var(--sc-primary)]/20' : ''
                      }`}
                      style={{
                        borderColor: selected
                          ? 'var(--sc-primary)'
                          : 'var(--sc-border)',
                        background: selected
                          ? 'var(--sc-surface-tint)'
                          : 'var(--sc-surface-soft)',
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold sc-ink">{item.name}</p>
                          <p className="text-[11px] sc-muted">{item.nameMy}</p>
                        </div>
                        {selected && (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--sc-primary)]" />
                        )}
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <div
                          className="rounded-xl border border-black/10 p-1.5"
                          style={{ backgroundColor: item.swatches.light.canvas }}
                        >
                          <div className="mb-1 flex items-center gap-1 text-[9px] font-bold uppercase tracking-wide" style={{ color: item.swatches.light.ink }}>
                            <Sun className="h-2.5 w-2.5" /> Light
                          </div>
                          <div className="flex items-center gap-1">
                            {lightSwatches.map((color, idx) => (
                              <span
                                key={`light-${item.id}-${idx}`}
                                className="h-3 w-3 rounded-full border border-black/10"
                                style={{ backgroundColor: color }}
                              />
                            ))}
                          </div>
                        </div>
                        <div
                          className="rounded-xl border border-white/10 p-1.5"
                          style={{ backgroundColor: item.swatches.dark.canvas }}
                        >
                          <div className="mb-1 flex items-center gap-1 text-[9px] font-bold uppercase tracking-wide" style={{ color: item.swatches.dark.ink }}>
                            <Moon className="h-2.5 w-2.5" /> Dark
                          </div>
                          <div className="flex items-center gap-1">
                            {darkSwatches.map((color, idx) => (
                              <span
                                key={`dark-${item.id}-${idx}`}
                                className="h-3 w-3 rounded-full border border-white/15"
                                style={{ backgroundColor: color }}
                              />
                            ))}
                          </div>
                        </div>
                      </div>

                      <p className="mt-2.5 text-[11px] leading-relaxed sc-muted">
                        {item.tagline}
                      </p>

                      {selected && (
                        <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-[var(--sc-primary)]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Active palette
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-[var(--sc-border)] pt-4 space-y-4">
              <div>
                <h3 className="text-sm font-bold sc-ink">Appearance Mode</h3>
                <p className="mt-0.5 text-xs sc-muted">
                  Choose Light, Dark, or match your device. You can also toggle quickly
                  with the sun/moon button in the header.
                </p>
                <div
                  role="radiogroup"
                  aria-label="Appearance mode"
                  className="mt-3 grid grid-cols-3 gap-2"
                >
                  {colorModeOptions.map((opt) => {
                    const Icon = opt.icon;
                    const active = colorMode === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setColorMode(opt.value)}
                        className="press-bounce inline-flex items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-left cursor-pointer"
                        style={{
                          borderColor: active ? 'var(--sc-primary)' : 'var(--sc-border)',
                          background: active
                            ? 'var(--sc-surface-tint)'
                            : 'var(--sc-surface-soft)',
                        }}
                      >
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            active ? 'text-[var(--sc-primary)]' : 'sc-muted'
                          }`}
                        />
                        <span className="min-w-0">
                          <span className="block text-xs font-bold sc-ink">{opt.label}</span>
                          <span className="block text-[10px] sc-muted truncate">{opt.hint}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-[var(--sc-border)] pt-4">
                <h3 className="text-sm font-bold sc-ink">Festival Overlay</h3>
                <p className="mt-0.5 text-xs sc-muted">
                  Delicate seasonal motifs that celebrate Myanmar festivals. Auto follows
                  the calendar — Thingyan petals in April, glowing lanterns around
                  Thadingyut &amp; Tazaungdaing, and golden sparkles for New Year.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {festivalOptions.map((opt) => {
                    const active = festivalPreview === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setFestivalPreview(opt.value)}
                        className="press-bounce rounded-full border px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
                        style={{
                          borderColor: active ? 'var(--sc-primary)' : 'var(--sc-border)',
                          background: active
                            ? 'var(--sc-primary)'
                            : 'var(--sc-surface-soft)',
                          color: active ? '#FFFFFF' : 'var(--sc-ink)',
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 border-t border-[var(--sc-border)] pt-4">
                <div className="flex items-start gap-2.5">
                  <Languages className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sc-primary)]" />
                  <div>
                    <h3 className="text-sm font-bold sc-ink">Myanmar Numerals</h3>
                    <p className="mt-0.5 text-xs sc-muted">
                      Show soft Myanmar digits (၀–၉) alongside English scores and
                      question counters when students use မြန်မာ or Both language mode.
                    </p>
                  </div>
                </div>
                <Toggle
                  checked={myanmarNumerals}
                  onChange={setMyanmarNumerals}
                  label="Toggle Myanmar Numerals"
                />
              </div>

              <div className="flex items-center justify-between gap-4 border-t border-[var(--sc-border)] pt-4">
                <div>
                  <h3 className="text-sm font-bold sc-ink">Interface Motion</h3>
                  <p className="mt-0.5 text-xs sc-muted">
                    Enable springy navigation, card entrances, and lively celebrations.
                    Always respects your device&apos;s reduced-motion setting.
                  </p>
                </div>
                <Toggle
                  checked={motionEnabled}
                  onChange={setMotionEnabled}
                  label="Toggle Interface Motion"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Account & Profile */}
        <section className="mt-7">
          <h2 className="text-xs font-bold uppercase tracking-wider sc-muted mb-3 px-1">
            Account &amp; Profile
          </h2>
          <div className="glass-card rounded-3xl p-5 sm:p-6">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-gradient text-white font-bold text-xl shadow-sm">
                {profileName.trim().charAt(0).toUpperCase() || (
                  <User className="h-6 w-6" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-base font-bold sc-ink truncate">
                  {profileName.trim() || 'Teacher'}
                </h2>
                <p className="text-sm sc-muted truncate">{user?.email}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--sc-primary)]/30 bg-[var(--sc-surface-tint)] px-2.5 py-0.5 text-xs font-semibold sc-ink">
                    {previewHonorific.en} · {previewHonorific.my}
                  </span>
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

            <div className="mt-5 space-y-4 border-t border-[var(--sc-border)] pt-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <label htmlFor="teacher-profile-name" className="block">
                  <span className="text-xs font-bold uppercase tracking-wider sc-muted">
                    Name
                  </span>
                  <input
                    id="teacher-profile-name"
                    type="text"
                    value={profileName}
                    onChange={(e) => {
                      setProfileName(e.target.value);
                      if (profileError) setProfileError(null);
                    }}
                    placeholder="e.g. Peter"
                    autoComplete="name"
                    className="input-glass mt-1.5 w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </label>

                <label htmlFor="teacher-profile-age" className="block">
                  <span className="flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider sc-muted">
                    <span>Age</span>
                    <span className="text-[10px] font-medium normal-case tracking-normal">
                      Optional · 16–100
                    </span>
                  </span>
                  <input
                    id="teacher-profile-age"
                    type="number"
                    inputMode="numeric"
                    min={16}
                    max={100}
                    step={1}
                    value={profileAge}
                    onChange={(e) => {
                      setProfileAge(e.target.value);
                      if (profileError) setProfileError(null);
                    }}
                    placeholder="e.g. 28"
                    className="input-glass mt-1.5 w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </label>
              </div>

              <div>
                <span className="text-xs font-bold uppercase tracking-wider sc-muted">
                  Gender &amp; Honorific
                </span>
                <div
                  role="radiogroup"
                  aria-label="Teacher gender and honorific"
                  className="mt-1.5 grid grid-cols-2 gap-2 rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-surface-soft)] p-1.5"
                >
                  {genderOptions.map((opt) => {
                    const active = profileGender === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          setProfileGender(opt.value);
                          if (profileError) setProfileError(null);
                        }}
                        className="press-bounce inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold cursor-pointer transition-colors"
                        style={{
                          background: active ? 'var(--sc-primary)' : 'transparent',
                          color: active ? '#FFFFFF' : 'var(--sc-ink)',
                          boxShadow: active
                            ? '0 4px 12px color-mix(in srgb, var(--sc-primary) 28%, transparent)'
                            : 'none',
                        }}
                      >
                        <span>{opt.label}</span>
                        <span
                          lang="my"
                          className="font-my text-[11px] opacity-90"
                        >
                          {opt.my}
                        </span>
                        <span className="opacity-70">/ {opt.en}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {profileError && (
                <div className="flex items-start gap-2 rounded-xl border border-[#A8323E]/25 bg-[#A8323E]/6 px-3.5 py-2.5 text-xs font-medium text-[#6E2430]">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {profileError}
                </div>
              )}

              <div className="flex flex-col gap-3 rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-surface-soft)] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <span className="text-[11px] font-bold uppercase tracking-wider sc-muted">
                    Live greeting preview
                  </span>
                  <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span className="text-sm font-bold sc-ink">
                      {previewGreetingEn}
                    </span>
                    <span
                      lang="my"
                      className="font-my text-sm font-semibold text-[var(--sc-primary)]"
                    >
                      {previewGreetingMy}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={savingProfile}
                  onClick={() => void handleSaveProfile()}
                  className="btn-brand press-bounce inline-flex shrink-0 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer"
                >
                  {savingProfile ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  {savingProfile ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Connected Apps */}
        <section className="mt-7">
          <h2 className="text-xs font-bold uppercase tracking-wider sc-muted mb-3 px-1">
            Connected Apps
          </h2>

          <div className="glass-card rounded-3xl p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-gradient text-white shadow-sm">
                  <Link2 className="h-5.5 w-5.5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold sc-ink">SayarLog</h3>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        config.enabled
                          ? 'border-[#2D6A6E]/30 bg-[#DCECEF]/80 text-[#235457]'
                          : 'border-[var(--sc-border)] text-[var(--sc-muted)]'
                      }`}
                    >
                      {config.enabled ? (
                        <>
                          <CheckCircle2 className="h-3 w-3" />
                          Sync Active
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-3 w-3" />
                          Optional Integration
                        </>
                      )}
                    </span>
                  </div>
                  <p className="mt-1 text-sm sc-muted max-w-lg leading-relaxed">
                    Sync exam links and student scores into SayarLog. Every result carries
                    the student reference from{' '}
                    <code className="rounded bg-[#1E2028]/8 px-1.5 py-0.5 text-[11px] sc-ink">
                      ?studentRef=
                    </code>{' '}
                    links.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0 sm:pt-1">
                <span className="text-xs font-semibold sc-muted">Enable Sync</span>
                <Toggle
                  checked={config.enabled}
                  onChange={handleToggleIntegration}
                  label="Enable SayarLog Sync"
                />
              </div>
            </div>

            <div
              className={`mt-5 border-t border-[var(--sc-border)] pt-5 space-y-5 transition-opacity ${
                config.enabled ? '' : 'opacity-65'
              }`}
            >
              {/* Sync Key */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-[var(--sc-primary)]" />
                    <h4 className="text-sm font-bold sc-ink">Sync Key</h4>
                  </div>
                  {config.syncKeyCreatedAt && (
                    <span className="text-[11px] sc-muted">
                      Created{' '}
                      {new Date(config.syncKeyCreatedAt).toLocaleDateString(undefined, {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs sc-muted">
                  Paste this key into SayarLog to authorize score syncs for this
                  workspace.
                </p>

                {config.syncKey ? (
                  <div className="mt-3 flex flex-col md:flex-row gap-2">
                    <div className="flex-1 min-w-0 rounded-xl border border-[var(--sc-border)] bg-[var(--sc-surface-soft)] px-3.5 py-2.5 font-mono text-xs sc-ink overflow-x-auto whitespace-nowrap">
                      {syncKeyDisplay}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowSyncKey((prev) => !prev)}
                        className="glass-pill inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold sc-ink hover:text-[var(--sc-primary)] cursor-pointer"
                      >
                        {showSyncKey ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                        {showSyncKey ? 'Hide' : 'Reveal'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCopySyncKey()}
                        className="glass-pill inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold sc-ink hover:text-[var(--sc-primary)] cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Copy
                      </button>
                      <button
                        type="button"
                        onClick={handleGenerateSyncKey}
                        className="glass-pill inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold sc-ink hover:text-[var(--sc-primary)] cursor-pointer"
                      >
                        <RefreshCcw className="h-3.5 w-3.5" />
                        Regenerate
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleGenerateSyncKey}
                    className="btn-brand mt-3 inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Generate Sync Key
                  </button>
                )}
              </div>

              {/* Webhook URL */}
              <div>
                <label
                  htmlFor="sayarlog-webhook"
                  className="flex items-center gap-2 text-sm font-bold sc-ink"
                >
                  <Webhook className="h-4 w-4 text-[var(--sc-primary)]" />
                  Webhook URL
                  <span className="text-[11px] font-medium sc-muted">(optional)</span>
                </label>
                <p className="mt-1 text-xs sc-muted">
                  When set, completed score payloads can be pushed to this SayarLog
                  webhook endpoint.
                </p>
                <input
                  id="sayarlog-webhook"
                  type="url"
                  value={config.webhookUrl ?? ''}
                  onChange={(e) => handleWebhookChange(e.target.value)}
                  onBlur={handleWebhookBlur}
                  disabled={!config.enabled}
                  placeholder="https://sayarlog.app/api/webhooks/sayarcheck"
                  className="input-glass mt-2.5 w-full rounded-xl px-3.5 py-2.5 text-sm disabled:cursor-not-allowed"
                />
              </div>

              {/* Auto-sync */}
              <div className="flex items-center justify-between gap-4 rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-surface-soft)] px-4 py-3">
                <div>
                  <h4 className="text-sm font-bold sc-ink">Auto-Sync New Scores</h4>
                  <p className="mt-0.5 text-xs sc-muted">
                    Automatically push newly graded submissions once SayarLog is
                    connected.
                  </p>
                </div>
                <Toggle
                  checked={config.autoSyncScores}
                  disabled={!config.enabled}
                  onChange={(next) =>
                    void persistConfig({ ...config, autoSyncScores: next })
                  }
                  label="Toggle Auto-Sync New Scores"
                />
              </div>

              {/* Preview */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[var(--sc-border)] pt-4">
                <div className="flex items-start gap-2">
                  <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-[#2D6A6E]" />
                  <p className="text-xs sc-muted leading-relaxed">
                    {configLoaded
                      ? 'Preview the exact JSON SayarLog receives for your latest test.'
                      : 'Loading integration settings...'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPreview(true)}
                  className="glass-pill inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-xs font-semibold sc-ink hover:text-[var(--sc-primary)] cursor-pointer shrink-0"
                >
                  <FileJson className="h-3.5 w-3.5" />
                  Preview JSON Payload
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Data & Storage */}
        <section className="mt-7">
          <h2 className="text-xs font-bold uppercase tracking-wider sc-muted mb-3 px-1">
            Data &amp; Storage
          </h2>
          <div className="glass-card rounded-3xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-[#1E2028]/6 p-2.5 text-[#1E2028]">
                <Database className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-sm font-bold sc-ink">
                  {firebaseReady && !isDemo
                    ? 'Connected to Cloud Firestore'
                    : 'Running in Local Demo Storage'}
                </h3>
                <p className="mt-1 text-xs sc-muted leading-relaxed">
                  {firebaseReady
                    ? 'Firebase environment variables are detected. Authenticated teachers persist tests, submissions, and integration settings directly in Firestore.'
                    : 'Add VITE_FIREBASE_* keys to your .env file to switch from localStorage Demo Mode to Cloud Firestore + Firebase Auth.'}
                </p>
              </div>
            </div>

            {isDemo && (
              <div className="border-t border-[var(--sc-border)] pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs sc-muted">
                  Restore the default sample ESL tests and starter submissions (including
                  Exam Mode integrity demo data). SayarLog test exports work in Demo Mode
                  too.
                </p>
                <button
                  type="button"
                  onClick={handleResetDemo}
                  className="glass-pill inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold sc-ink hover:text-[var(--sc-primary)] cursor-pointer shrink-0"
                >
                  <RefreshCcw className="h-3.5 w-3.5" />
                  Reset Demo Data
                </button>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Preview JSON Payload Drawer */}
      {showPreview && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#1E2028]/45 backdrop-blur-xs"
          onClick={() => setShowPreview(false)}
        >
          <div
            className="h-full w-full max-w-2xl bg-[var(--sc-surface-strong)] shadow-2xl flex flex-col overflow-hidden border-l border-[var(--sc-border)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--sc-border)] px-5 sm:px-6 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <FileJson className="h-5 w-5 text-[var(--sc-primary)]" />
                  <h2 className="text-lg font-bold sc-ink">SayarLog JSON Preview</h2>
                </div>
                <p className="mt-1 text-xs sc-muted">
                  {previewTest
                    ? `${previewTest.title} · /t/${previewTest.shareCode}`
                    : 'Latest test snapshot'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!previewPayload}
                  onClick={() => void handleCopyPreview()}
                  className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold sc-ink hover:text-[var(--sc-primary)] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copy JSON
                </button>
                <button
                  type="button"
                  onClick={() => setShowPreview(false)}
                  className="rounded-full p-1.5 sc-muted hover:bg-[#1E2028]/8 hover:text-[var(--sc-ink)] cursor-pointer"
                  aria-label="Close JSON preview"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5">
              {previewLoading ? (
                <div className="flex items-center justify-center gap-2 py-16 text-sm sc-muted">
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--sc-primary)]" />
                  Building preview...
                </div>
              ) : previewError ? (
                <div className="rounded-2xl border border-[#A8323E]/25 bg-[#A8323E]/6 p-4 text-sm text-[#6E2430] flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  {previewError}
                </div>
              ) : previewPayload ? (
                <pre className="rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-surface-soft)] p-4 text-[11px] sm:text-xs font-mono sc-ink overflow-x-auto whitespace-pre leading-relaxed">
                  {JSON.stringify(previewPayload, null, 2)}
                </pre>
              ) : (
                <div className="rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-surface-soft)] p-8 text-center">
                  <FileJson className="mx-auto h-8 w-8 sc-muted opacity-50" />
                  <p className="mt-3 text-sm font-semibold sc-ink">
                    No tests available yet
                  </p>
                  <p className="mt-1 text-xs sc-muted">
                    Create a test and collect a submission to preview a SayarLog payload.
                  </p>
                </div>
              )}

              <div className="mt-4 rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-surface-soft)] p-4 text-xs sc-muted leading-relaxed">
                <p className="font-semibold sc-ink">Student link format</p>
                <code className="mt-1.5 block rounded-lg bg-[#1E2028]/6 px-3 py-2 font-mono text-[11px] sc-ink overflow-x-auto whitespace-nowrap">
                  {`${typeof window !== 'undefined' ? window.location.origin : ''}/t/${
                    previewTest?.shareCode ?? 'EXM509'
                  }?studentRef=stu_123`}
                </code>
                <p className="mt-2">
                  The <code>studentRef</code> query parameter automatically attaches to the
                  resulting submission and appears in each exported score record.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
