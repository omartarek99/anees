import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';

// Written ONLY when the person picks a theme with the toggle (it used to be written on every visit, which turned the first-visit default into a "choice"); the old key is ignored.
const STORAGE_KEY = 'anees_theme_choice';

type Theme = 'light' | 'dark';

type ThemeContextValue = {
  theme: Theme;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function getInitialTheme(): Theme {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(STORAGE_KEY);
  } catch {
    /* private mode */
  }
  if (stored === 'light' || stored === 'dark') return stored;
  // No choice yet: the first visit is dark; after the person picks a theme, that pick is kept.
  return 'dark';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  // Reads `theme` from the closure rather than using the setState(prev => ...) updater form
  // on purpose: React (in StrictMode/dev) can invoke that updater more than once per actual
  // commit, and this needs to stay a plain, non-idempotent-unsafe toggle, not a function with
  // side effects React might call an extra time.
  const toggleTheme = useCallback(() => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try {
      localStorage.setItem(STORAGE_KEY, next); // the person chose: remembered from now on
    } catch {
      /* private mode: it just starts dark again next time */
    }
  }, [theme]);

  return <ThemeContext.Provider value={{ theme, toggleTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
