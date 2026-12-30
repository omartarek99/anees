import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { translate, type Lang } from './i18n';
import { localePath, splitLocale } from './locale';

const STORAGE_KEY = 'anees_lang';

type LanguageContextValue = {
  lang: Lang;
  dir: 'ltr' | 'rtl';
  /** The language the person picked (or the one they first read the site in); null until then. */
  chosen: Lang | null;
  setLang: (lang: Lang) => void;
  toggleLang: () => void;
  t: (path: string, vars?: Record<string, string | number>) => string;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

function readChosen(): Lang | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === 'en' || stored === 'ar' ? stored : null;
  } catch {
    return null; // private mode, or the build's pre-rendering (no browser)
  }
}

/** The language a page is shown in: a public page's address decides it ("/en/login" is English, "/login" Arabic, lib/locale.ts);
 *  every other page, "/" included (a signed-in person's home), follows the person's choice, else Arabic. */
function pageLanguage(pathname: string, chosen: Lang | null): Lang {
  const { lang } = splitLocale(pathname);
  return lang && pathname !== '/' ? lang : chosen ?? 'ar';
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const [chosen, setChosen] = useState<Lang | null>(readChosen);
  const lang = pageLanguage(pathname, chosen);
  const dir: 'ltr' | 'rtl' = lang === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.dir = dir;
    document.documentElement.lang = lang;
  }, [lang, dir]);

  // Saves the choice. On a public page the language is in the address, so the caller also goes to the page's other
  // address (LanguageToggle, the landing page's language rail).
  const setLang = useCallback((next: Lang) => {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* private mode: the choice lasts for this visit */
    }
    setChosen(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === 'ar' ? 'en' : 'ar');
  }, [lang, setLang]);

  const t = useCallback((path: string, vars?: Record<string, string | number>) => translate(lang, path, vars), [lang]);

  return <LanguageContext.Provider value={{ lang, dir, chosen, setLang, toggleLang, t }}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}

/** For a visitor (not signed in) on the landing page, log in or sign up: the address of the same page in the language they
 *  chose, when that is not this page's language (someone who picked English and types the bare domain gets "/en"), else
 *  null. A first visit keeps the page's language as their choice, so the app they sign in to speaks it too. Search engines
 *  keep nothing between visits, so they always get the page they asked for. `visitor` is false while that is not known yet. */
export function useVisitorLanguageRedirect(visitor = true): string | null {
  const { pathname, search, hash } = useLocation();
  const { chosen, setLang } = useLanguage();
  const { lang: pageLang, base } = splitLocale(pathname);
  useEffect(() => {
    if (visitor && pageLang && !chosen) setLang(pageLang);
  }, [visitor, pageLang, chosen, setLang]);
  return visitor && pageLang && chosen && chosen !== pageLang ? localePath(base, chosen) + search + hash : null;
}
