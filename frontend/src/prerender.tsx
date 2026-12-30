// Build-time only (npm run build -> scripts/prerender.mjs): renders each public page, in each language, to HTML for the
// pre-rendered pages search engines and AI crawlers read. Not part of the site's own scripts.
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { ThemeProvider } from './lib/theme-context';
import { LanguageProvider } from './lib/language-context';
import { DialogProvider } from './lib/dialog';
import { AuthProvider } from './lib/auth-context';
import { FeaturesProvider } from './lib/features-context';
import { LOCALIZED_PATHS, localePath, splitLocale } from './lib/locale';
import { PAGE_SEO } from './lib/seo';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { PrivacyPolicyPage } from './pages/PrivacyPolicyPage';
import { TermsPage } from './pages/TermsPage';
import { CookiePolicyPage } from './pages/CookiePolicyPage';
import { Footer } from './components/Footer';

export { LOCALIZED_PATHS, localePath, PAGE_SEO };

const PAGES = {
  '/': LandingPage,
  '/login': LoginPage,
  '/signup': SignupPage,
  '/privacy': PrivacyPolicyPage,
  '/terms': TermsPage,
  '/cookies': CookiePolicyPage,
} as const;

/** The page at `url` ("/en/login"...) as a visitor who is not signed in sees it, in the language of its address. */
export function render(url: string): string {
  const base = splitLocale(url).base as keyof typeof PAGES;
  const Page = PAGES[base];
  return renderToString(
    <StaticRouter location={url}>
      <ThemeProvider>
        <LanguageProvider>
          <DialogProvider>
            <AuthProvider>
              <FeaturesProvider>
                <Page />
                {/* Log in and sign up have the site footer under them in the app (App.tsx PublicOnlyLayout). */}
                {(base === '/login' || base === '/signup') && <Footer />}
              </FeaturesProvider>
            </AuthProvider>
          </DialogProvider>
        </LanguageProvider>
      </ThemeProvider>
    </StaticRouter>
  );
}
