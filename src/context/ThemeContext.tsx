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
  | 'inle-slate'
  | 'bagan-amber'
  | 'laphet-sage'
  | 'irrawaddy-dusk';

export type ColorMode = 'light' | 'dark' | 'system';
export type ResolvedColorMode = 'light' | 'dark';
export type FestivalPreview = 'auto' | 'off' | 'thingyan' | 'thadingyut' | 'sparkles';

export interface ThemeSwatches {
  canvas: string;
  surface: string;
  primary: string;
  accent: string;
  complement: string;
  ink: string;
}

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  nameMy: string;
  tagline: string;
  swatches: {
    light: ThemeSwatches;
    dark: ThemeSwatches;
  };
}

export const THEMES: ThemeMeta[] = [
  {
    id: 'crimson-cream',
    name: 'Crimson Cream',
    nameMy: 'ကြက်သွေးနီ ခရင်မ်',
    tagline: 'Warm cream & padauk crimson inspired by the SayarCheck emblem.',
    swatches: {
      light: {
        canvas: '#F5F1E8',
        surface: '#FFFCF6',
        primary: '#6E2430',
        accent: '#A8323E',
        complement: '#2D6A6E',
        ink: '#1E2028',
      },
      dark: {
        canvas: '#190F13',
        surface: '#2F1E25',
        primary: '#D97889',
        accent: '#EC97A6',
        complement: '#6CC0B8',
        ink: '#F7ECE8',
      },
    },
  },
  {
    id: 'inle-slate',
    name: 'Inle Slate',
    nameMy: 'အင်းလေး ကျောက်ပြား',
    tagline: 'Misty lake slate-teal & terracotta, calm as dawn over Inle.',
    swatches: {
      light: {
        canvas: '#EEF3F4',
        surface: '#F8FBFB',
        primary: '#245C66',
        accent: '#3B7F8A',
        complement: '#C06648',
        ink: '#18262B',
      },
      dark: {
        canvas: '#0D171C',
        surface: '#162A32',
        primary: '#5CBDB8',
        accent: '#84D6D0',
        complement: '#E29C7A',
        ink: '#E8F3F3',
      },
    },
  },
  {
    id: 'bagan-amber',
    name: 'Bagan Amber',
    nameMy: 'ပုဂံ ပယင်းရောင်',
    tagline: 'Sunlit sandstone & burnt ochre glowing like Bagan at golden hour.',
    swatches: {
      light: {
        canvas: '#F6EFE2',
        surface: '#FCF8F0',
        primary: '#9A521E',
        accent: '#C46E2E',
        complement: '#46587C',
        ink: '#2B2118',
      },
      dark: {
        canvas: '#1A1410',
        surface: '#2E2118',
        primary: '#DDA45E',
        accent: '#F0BE7D',
        complement: '#8198BE',
        ink: '#F7EEDF',
      },
    },
  },
  {
    id: 'laphet-sage',
    name: 'Laphet Sage',
    nameMy: 'လက်ဖက် စိမ်းညင်း',
    tagline: 'Calm tea-leaf green & muted clay with a grounded, botanical feel.',
    swatches: {
      light: {
        canvas: '#EEF2EA',
        surface: '#F8FBF6',
        primary: '#2F5D4A',
        accent: '#4A7A63',
        complement: '#B46A4F',
        ink: '#1B2621',
      },
      dark: {
        canvas: '#0D1612',
        surface: '#16271F',
        primary: '#63BA91',
        accent: '#86D2AF',
        complement: '#D89F84',
        ink: '#E9F4EC',
      },
    },
  },
  {
    id: 'irrawaddy-dusk',
    name: 'Irrawaddy Dusk',
    nameMy: 'ဧရာဝတီ ညနေခင်း',
    tagline: 'Cool twilight indigo & warm coral like lanterns along the river.',
    swatches: {
      light: {
        canvas: '#F2F1F8',
        surface: '#FAF9FD',
        primary: '#3D3F78',
        accent: '#5A5DA0',
        complement: '#D06A54',
        ink: '#1E2030',
      },
      dark: {
        canvas: '#0E1020',
        surface: '#1A1C38',
        primary: '#8C90EA',
        accent: '#ADB0F6',
        complement: '#F3AA8C',
        ink: '#F0EEFA',
      },
    },
  },
];

const THEME_STORAGE_KEY = 'sayarcheck_theme_v2';
const LEGACY_THEME_STORAGE_KEY = 'sayarcheck_theme_v1';
const COLOR_MODE_STORAGE_KEY = 'sayarcheck_color_mode_v1';
const MOTION_STORAGE_KEY = 'sayarcheck_motion_v1';
const FESTIVAL_STORAGE_KEY = 'sayarcheck_festival_mode_v1';
const LEGACY_FESTIVAL_BOOL_KEY = 'sayarcheck_festival_v1';
const MYANMAR_NUMERALS_STORAGE_KEY = 'sayarcheck_myanmar_numerals_v1';

const VALID_THEME_IDS = new Set<ThemeId>(THEMES.map((t) => t.id));
const VALID_COLOR_MODES = new Set<ColorMode>(['light', 'dark', 'system']);
const VALID_FESTIVAL_PREVIEWS = new Set<FestivalPreview>([
  'auto',
  'off',
  'thingyan',
  'thadingyut',
  'sparkles',
]);

const LEGACY_THEME_MAP: Record<
  string,
  { theme: ThemeId; mode?: ColorMode }
> = {
  'espresso-night': { theme: 'crimson-cream', mode: 'dark' },
  'matcha-slate': { theme: 'inle-slate', mode: 'light' },
  'midnight-ink': { theme: 'inle-slate', mode: 'dark' },
  'amber-study': { theme: 'bagan-amber', mode: 'light' },
};

function readStoredTheme(): ThemeId {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY) as ThemeId | null;
    if (raw && VALID_THEME_IDS.has(raw)) return raw;
    const legacy = localStorage.getItem(LEGACY_THEME_STORAGE_KEY);
    if (legacy && LEGACY_THEME_MAP[legacy]) {
      return LEGACY_THEME_MAP[legacy].theme;
    }
  } catch {
    // ignore
  }
  return 'crimson-cream';
}

function readStoredColorMode(): ColorMode {
  try {
    const raw = localStorage.getItem(COLOR_MODE_STORAGE_KEY) as ColorMode | null;
    if (raw && VALID_COLOR_MODES.has(raw)) return raw;
    const legacy = localStorage.getItem(LEGACY_THEME_STORAGE_KEY);
    if (legacy && LEGACY_THEME_MAP[legacy]?.mode) {
      return LEGACY_THEME_MAP[legacy].mode!;
    }
  } catch {
    // ignore
  }
  return 'system';
}

function readStoredFestivalPreview(): FestivalPreview {
  try {
    const raw = localStorage.getItem(FESTIVAL_STORAGE_KEY) as FestivalPreview | null;
    if (raw && VALID_FESTIVAL_PREVIEWS.has(raw)) return raw;
    const legacy = localStorage.getItem(LEGACY_FESTIVAL_BOOL_KEY);
    if (legacy === 'false') return 'off';
  } catch {
    // ignore
  }
  return 'auto';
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
  colorMode: ColorMode;
  effectiveColorMode: ResolvedColorMode;
  isDark: boolean;
  setTheme: (next: ThemeId) => void;
  setColorMode: (next: ColorMode) => void;
  toggleColorMode: () => void;
  motionEnabled: boolean;
  setMotionEnabled: (enabled: boolean) => void;
  festivalPreview: FestivalPreview;
  setFestivalPreview: (next: FestivalPreview) => void;
  festivalEnabled: boolean;
  myanmarNumerals: boolean;
  setMyanmarNumerals: (enabled: boolean) => void;
  prefersReducedMotion: boolean;
  shouldAnimate: boolean;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeId>(() =>
    typeof window !== 'undefined' ? readStoredTheme() : 'crimson-cream'
  );
  const [colorMode, setColorModeState] = useState<ColorMode>(() =>
    typeof window !== 'undefined' ? readStoredColorMode() : 'system'
  );
  const [systemDark, setSystemDark] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });
  const [motionEnabled, setMotionEnabledState] = useState<boolean>(() =>
    typeof window !== 'undefined' ? readStoredBool(MOTION_STORAGE_KEY, true) : true
  );
  const [festivalPreview, setFestivalPreviewState] = useState<FestivalPreview>(() =>
    typeof window !== 'undefined' ? readStoredFestivalPreview() : 'auto'
  );
  const [myanmarNumerals, setMyanmarNumeralsState] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? readStoredBool(MYANMAR_NUMERALS_STORAGE_KEY, true)
      : true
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

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event: MediaQueryListEvent) => {
      setSystemDark(event.matches);
    };
    setSystemDark(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const themeMeta = useMemo(
    () => THEMES.find((t) => t.id === theme) ?? THEMES[0],
    [theme]
  );

  const effectiveColorMode: ResolvedColorMode =
    colorMode === 'system' ? (systemDark ? 'dark' : 'light') : colorMode;
  const isDark = effectiveColorMode === 'dark';
  const shouldAnimate = motionEnabled && !prefersReducedMotion;

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-scheme', effectiveColorMode);
    root.setAttribute('data-color-mode', colorMode);
    root.setAttribute('data-motion', shouldAnimate ? 'full' : 'reduced');
    root.style.colorScheme = effectiveColorMode;
  }, [theme, colorMode, effectiveColorMode, shouldAnimate]);

  const setTheme = useCallback((next: ThemeId) => {
    setThemeState(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  const setColorMode = useCallback((next: ColorMode) => {
    setColorModeState(next);
    try {
      localStorage.setItem(COLOR_MODE_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  const toggleColorMode = useCallback(() => {
    setColorMode(isDark ? 'light' : 'dark');
  }, [isDark, setColorMode]);

  const setMotionEnabled = useCallback((enabled: boolean) => {
    setMotionEnabledState(enabled);
    try {
      localStorage.setItem(MOTION_STORAGE_KEY, String(enabled));
    } catch {
      // ignore
    }
  }, []);

  const setFestivalPreview = useCallback((next: FestivalPreview) => {
    setFestivalPreviewState(next);
    try {
      localStorage.setItem(FESTIVAL_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  const setMyanmarNumerals = useCallback((enabled: boolean) => {
    setMyanmarNumeralsState(enabled);
    try {
      localStorage.setItem(MYANMAR_NUMERALS_STORAGE_KEY, String(enabled));
    } catch {
      // ignore
    }
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      themeMeta,
      colorMode,
      effectiveColorMode,
      isDark,
      setTheme,
      setColorMode,
      toggleColorMode,
      motionEnabled,
      setMotionEnabled,
      festivalPreview,
      setFestivalPreview,
      festivalEnabled: festivalPreview !== 'off',
      myanmarNumerals,
      setMyanmarNumerals,
      prefersReducedMotion,
      shouldAnimate,
    }),
    [
      theme,
      themeMeta,
      colorMode,
      effectiveColorMode,
      isDark,
      setTheme,
      setColorMode,
      toggleColorMode,
      motionEnabled,
      setMotionEnabled,
      festivalPreview,
      setFestivalPreview,
      myanmarNumerals,
      setMyanmarNumerals,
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
