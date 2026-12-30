import type { Lang } from './i18n';

// The public pages exist in both languages, each at its own address: Arabic at the plain path, English under /en
// ("/" and "/en", "/login" and "/en/login"...). Google indexes a language only when it has an address, and the
// pre-rendered pages (scripts/prerender.mjs) are built from this list. Every other page follows the language the
// person chose (language-context.tsx).
export const LOCALIZED_PATHS = ['/', '/login', '/signup', '/privacy', '/terms', '/cookies'] as const;

/** The page's language and its address without the language: "/en/login" -> en + "/login"; "/login" -> ar + "/login";
 *  "/reels" -> no language (not a public page). */
export function splitLocale(pathname: string): { lang: Lang | null; base: string } {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const english = path === '/en' || path.startsWith('/en/');
  const base = english ? path.slice(3) || '/' : path;
  if (!(LOCALIZED_PATHS as readonly string[]).includes(base)) return { lang: null, base: path };
  return { lang: english ? 'en' : 'ar', base };
}

/** The address of a public page in a language: localePath('/login', 'en') -> "/en/login". Other paths are returned as they are. */
export function localePath(base: string, lang: Lang): string {
  if (!(LOCALIZED_PATHS as readonly string[]).includes(base)) return base;
  if (lang === 'ar') return base;
  return base === '/' ? '/en' : `/en${base}`;
}
