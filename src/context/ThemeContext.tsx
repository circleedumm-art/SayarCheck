import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type ThemeId =
  | 'crimson-cream'
  | 'espresso-night'
  | 'matcha-slate'
  | 'midnight-ink'
  | 'amber-study';

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  nameMy: string;
  scheme: 'light' | 'dark';
  tagline: string;
  swatches: {
    canvas: string;
    surface: string;
    primary: string;
    accent: string;
    complement: string;
    ink: string;
  };
}

export const THEMES: ThemeMeta[] = [
  {
    id: 'crimson-cream',
    name: 'Crimson Cream',
    nameMy: 'ကြက်သွေးနီ ခရင်မ်',
    scheme: 'light',
    tagline: 'Logo-matched warm cream paper & deep burgundy with sage-teal complement.',
    swatches: {
      canvas: '#F5F1E8',
      surface: '#FFFCF6',
      primary: '#6E2430',
      accent: '#A8323E',
      complement: '#2D6A6E',
      ink: '#1E2028',
    },
  },
  {
    id: 'espresso-night',
    name: 'Espresso Night',
    nameMy: 'ညဘက် အက်စပရက်ဆို',
    scheme: 'dark',
    tagline: 'Deep charcoal-burgundy canvas with soft cream ink & muted rose highlights.',
    swatches: {
      canvas: '#161215',
      surface: '#221B20',
      primary: '#C45B6B',
      accent: '#DF7A87',
      complement: '#69B0AC',
      ink: '#F5EEE6',
    },
  },
  {
    id: 'matcha-slate',
    name: 'Matcha Slate',
    nameMy: 'မတ်ချာ ကျောက်ပြား',
    scheme: 'light',
    tagline: 'Calm botanical paper with slate-teal & warm terracotta accents.',
    swatches: {
      canvas: '#F1F4EE',
      surface: '#FAFBF8',
      primary: '#2B5B58',
      accent: '#3E7A74',
      complement: '#C46845',
      ink: '#1D2524',
    },
  },
  {
    id: 'midnight-ink',
    name: 'Midnight Ink',
    nameMy: 'သန်းခေါင်ယံ မှင်ပြာ',
    scheme: 'dark',
    tagline: 'Rich obsidian-slate night mode with cool mint-teal & warm amber highlights.',
    swatches: {
      canvas: '#0F151A',
      surface: '#172028',
      primary: '#3DA8A1',
      accent: '#67C6BE',
      complement: '#E3A454',
      ink: '#EAF1F2',
    },
  },
  {
    id: 'amber-study',
    name: 'Amber Study',
    nameMy: 'ပယင်း စာကြည့်ခန်း',
    scheme: 'light',
    tagline: 'Cozy sepia-linen light mode with burnt ochre & dusty indigo accents.',
    swatches: {
      canvas: '#F4EDE1',
      surface: '#FCF8F0',
      primary: '#9A521E',
      accent: '#C46E2E',
      complement: '#46587C',
      ink: '#2A221C',
    },
  },
];

const THEME_STORAGE_KEY = 'sayarcheck_theme_v1';
const MOTION_STORAGE_KEY = 'sayarcheck_motion_v1';
const FESTIVAL_STORAGE_KEY = 'sayarcheck_festival_v1';

const VALID_THEME_IDS = new Set<ThemeId>(THEMES.map((t) => t.id));

function readStoredTheme(): ThemeId {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY) as ThemeId | null;
    if (raw && VALID_THEME_IDS.has(raw)) return raw;
  } catch {
    // ignore
  }
  return 'crimson-cream';
}

function readStoredBool(key: string, fallback: boolean): boolean {
  try {
    const raw = localStorage.getItem(key);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
  } catch {
    // ignore
  }
  return fallback;
}

interface ThemeContextValue {
  theme: ThemeId;
  themeMeta: ThemeMeta;
  isDark: boolean;
  setTheme: (next: ThemeId) => void;
  motionEnabled: boolean;
  setMotionEnabled: (enabled: boolean) => void;
  festivalEnabled: boolean;
  setFestivalEnabled: (enabled: boolean) => void;
  prefersReducedMotion: boolean;
  shouldAnimate: boolean;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeId>(() =>
    typeof window !== 'undefined' ? readStoredTheme() : 'crimson-cream'
  );
  const [motionEnabled, setMotionEnabledState] = useState<boolean>(() =>
    typeof window !== 'undefined' ? readStoredBool(MOTION_STORAGE_KEY, true) : true
  );
  const [festivalEnabled, setFestivalEnabledState] = useState<boolean>(() =>
    typeof window !== 'undefined' ? readStoredBool(FESTIVAL_STORAGE_KEY, true) : true
  );
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };
    setPrefersReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const themeMeta = useMemo(
    () => THEMES.find((t) => t.id === theme) ?? THEMES[0],
    [theme]
  );

  const shouldAnimate = motionEnabled && !prefersReducedMotion;

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-scheme', themeMeta.scheme);
    root.setAttribute('data-motion', shouldAnimate ? 'full' : 'reduced');
    root.style.colorScheme = themeMeta.scheme;
  }, [theme, themeMeta.scheme, shouldAnimate]);

  const setTheme = useCallback((next: ThemeId) => {
    setThemeState(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  const setMotionEnabled = useCallback((enabled: boolean) => {
    setMotionEnabledState(enabled);
    try {
      localStorage.setItem(MOTION_STORAGE_KEY, String(enabled));
    } catch {
      // ignore
    }
  }, []);

  const setFestivalEnabled = useCallback((enabled: boolean) => {
    setFestivalEnabledState(enabled);
    try {
      localStorage.setItem(FESTIVAL_STORAGE_KEY, String(enabled));
    } catch {
      // ignore
    }
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      themeMeta,
      isDark: themeMeta.scheme === 'dark',
      setTheme,
      motionEnabled,
      setMotionEnabled,
      festivalEnabled,
      setFestivalEnabled,
      prefersReducedMotion,
      shouldAnimate,
    }),
    [
      theme,
      themeMeta,
      setTheme,
      motionEnabled,
      setMotionEnabled,
      festivalEnabled,
      setFestivalEnabled,
      prefersReducedMotion,
      shouldAnimate,
    ]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
