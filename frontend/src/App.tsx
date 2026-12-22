import { OfflineBar } from './components/OfflineBar';
import { DialogProvider } from './lib/dialog';
import { LevelGate } from './components/LevelGate';
import { Suspense, lazy, useEffect, useState, type ReactNode } from 'react';
import { Navigate, Route, BrowserRouter, Routes, Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/auth-context';
import { FeaturesProvider, useFeatures, type FeatureKey } from './lib/features-context';
import { FeatureClosed, SiteClosed } from './components/FeatureClosed';
import { LanguageProvider, useLanguage } from './lib/language-context';
import { ThemeProvider } from './lib/theme-context';
import { RankAura } from './components/RankAura';
import { RankSky } from './components/RankSky';
import { IntroSplash } from './components/IntroSplash';
import { trackPageview } from './lib/analytics';
import { Sidebar } from './components/Sidebar';
import { AvatarBoundary } from './components/avatar3d/AvatarBoundary';
import { PageBoundary } from './components/PageBoundary';
import { LanguageToggle } from './components/LanguageToggle';
import { ThemeToggle } from './components/ThemeToggle';
import { QuickMenu } from './components/QuickMenu';
import { ChangePasswordPage } from './pages/ChangePasswordPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { Footer } from './components/Footer';
import { WarningModal } from './components/WarningModal';
import { DoublePointsNotification } from './components/DoublePointsNotification';
import { CertificateAwardPopup } from './components/CertificateAwardPopup';
import { RankMilestonePopup } from './components/RankMilestonePopup';
import { ChallengeHost } from './components/ChallengeHost';
import { CookieConsentBanner } from './components/CookieConsentBanner';
import { GuideHost } from './components/GuideHost';
import { PrivacyPolicyPage } from './pages/PrivacyPolicyPage';
import { CompleteProfilePage } from './pages/CompleteProfilePage';
import { AdminMessageModal } from './components/AdminMessageModal';
import { PointsNoticeModal } from './components/PointsNoticeModal';
import { TermsPage } from './pages/TermsPage';
import { CookiePolicyPage } from './pages/CookiePolicyPage';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { VerifyEmailPage } from './pages/VerifyEmailPage';

// Every signed-in page loads on demand, so a visitor on the landing, login or signup pages doesn't
// download them (the Quarry alone pulls in three.js, ~1 MB).
const HomePage = lazy(() => import('./pages/HomePage').then((m) => ({ default: m.HomePage })));
// The landing page is for visitors only, so its animation code (gsap, the particle form) is not part of every other page's
// download either; a visit that opens on it starts fetching it at once, alongside the app, so it shows no later than before.
const loadLanding = () => import('./pages/LandingPage').then((m) => ({ default: m.LandingPage }));
if (window.location.pathname === '/' || window.location.pathname === '/welcome') void loadLanding();
const LandingPage = lazy(loadLanding);
const ReelsPage = lazy(() => import('./pages/ReelsPage').then((m) => ({ default: m.ReelsPage })));
const MapPage = lazy(() => import('./pages/MapPage').then((m) => ({ default: m.MapPage })));
const WorksheetsPage = lazy(() => import('./pages/WorksheetsPage').then((m) => ({ default: m.WorksheetsPage })));
const LeaderboardPage = lazy(() => import('./pages/LeaderboardPage').then((m) => ({ default: m.LeaderboardPage })));
const FriendsPage = lazy(() => import('./pages/FriendsPage').then((m) => ({ default: m.FriendsPage })));
const ProfilePage = lazy(() => import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const TeacherReelsPage = lazy(() => import('./pages/TeacherReelsPage').then((m) => ({ default: m.TeacherReelsPage })));
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));
const CraftPage = lazy(() => import('./pages/CraftPage').then((m) => ({ default: m.CraftPage })));
// Dev-only: the 3D map with made-up progress and no login (see the page). Not part of the production build.
const MapPreviewPage = import.meta.env.DEV ? lazy(() => import('./pages/MapPreviewPage').then((m) => ({ default: m.MapPreviewPage }))) : null;
const AnimalPreviewPage = import.meta.env.DEV ? lazy(() => import('./pages/AnimalPreviewPage').then((m) => ({ default: m.AnimalPreviewPage }))) : null;

// The "your rank dropped" pop-up is rare, so it is its own chunk: fetched a few seconds after sign-in, ready long before a drop needs it. Until it is
// there, a plain dark veil already covers the page.
const loadRankDemotion = () => import('./components/RankDemotionPopup').then((m) => ({ default: m.RankDemotionPopup }));
const RankDemotionPopup = lazy(loadRankDemotion);

function RankDemotion() {
  const { user } = useAuth();
  const isStudent = user?.role === 'student';
  useEffect(() => {
    if (!isStudent) return;
    const id = window.setTimeout(() => void loadRankDemotion().catch(() => {}), 4000);
    return () => window.clearTimeout(id);
  }, [isStudent]);
  if (!user?.rankDrop) return null;
  return (
    <Suspense fallback={<div className="rank-drop-veil" aria-hidden />}>
      <RankDemotionPopup />
    </Suspense>
  );
}

// Navigating to a new page starts at its top (e.g. the Terms link at the bottom of signup).
// Back/forward (POP) keep the browser's own scroll restoration.
function ScrollToTop() {
  const { pathname } = useLocation();
  const navType = useNavigationType();
  useEffect(() => {
    if (navType !== 'POP') window.scrollTo(0, 0);
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

function PageviewTracker() {
  const { pathname } = useLocation();
  useEffect(() => {
    trackPageview(pathname);
  }, [pathname]);
  return null;
}

// Each public page gets its own browser-tab title and search snippet, so Google can tell the login page from
// the signup page. The text is bilingual on purpose (not tied to the language toggle): Google reads the page in
// the site's default language, and people search for "Anees login" as often as "تسجيل الدخول".
// The landing page keeps the plain site title; the signed-in pages (APP_TITLES) are not in search results, so their tab
// title is the page's name in the chosen language, which also tells a screen reader where a link has taken you.
const SITE_TITLE = 'Anees | أنيس';
const APP_TITLES: Record<string, string> = {
  '/reels': 'nav.reels',
  '/map': 'nav.map',
  '/craft': 'nav.craft',
  '/worksheets': 'nav.worksheets',
  '/leaderboard': 'nav.leaderboard',
  '/friends': 'nav.friends',
  '/teacher/reels': 'nav.myReels',
  '/profile': 'home.myProfile',
  '/password': 'profile.changePassword',
  '/admin': 'nav.adminDashboard',
  '/admin/dashboard': 'nav.adminDashboard',
  '/admin/users': 'nav.adminUsers',
  '/admin/worksheets': 'nav.adminWorksheets',
  '/admin/videos': 'nav.adminVideos',
  '/admin/reports': 'nav.adminReports',
  '/admin/certificates': 'nav.adminCertificates',
  '/admin/teachers': 'nav.adminTeacherProofs',
  '/admin/features': 'nav.adminFeatures',
};
const PAGE_META: Record<string, { title: string; description: string }> = {
  '/login': {
    title: 'Log in | تسجيل الدخول | Anees',
    description: 'Log in to Anees to continue your lessons, quizzes and rewards. سجّل الدخول إلى أنيس لمتابعة دروسك واختباراتك ومكافآتك.',
  },
  '/signup': {
    title: 'Sign up | إنشاء حساب | Anees',
    description: 'Create your Anees account as a student or a teacher. أنشئ حسابك في أنيس كطالب أو معلّم وابدأ التعلّم.',
  },
  '/forgot-password': { title: 'Reset password | استعادة كلمة المرور | Anees', description: '' },
  '/verify-email': { title: 'Verify email | تفعيل البريد | Anees', description: '' },
  '/privacy': { title: 'Privacy policy | سياسة الخصوصية | Anees', description: '' },
  '/terms': { title: 'Terms and conditions | الشروط والأحكام | Anees', description: '' },
  '/cookies': { title: 'Cookie policy | سياسة ملفات تعريف الارتباط | Anees', description: '' },
};
let defaultDescription: string | null = null;
const SITE_ORIGIN = 'https://anees-qa.site';

function PageMeta() {
  const { pathname } = useLocation();
  const { t } = useLanguage();
  useEffect(() => {
    const meta = PAGE_META[pathname];
    const other = pathname.startsWith('/profile/') ? decodeURIComponent(pathname.slice(9)) : APP_TITLES[pathname] && t(APP_TITLES[pathname]);
    document.title = meta?.title ?? (other ? `${other} | ${t('auth.heroTitle')}` : SITE_TITLE);
    // Each public page names itself as the address Google should list (they all share one HTML shell, so without this the
    // login, sign-up and policy pages can look like copies of the home page); every other address points to the home page.
    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = `${SITE_ORIGIN}${meta ? pathname : '/'}`;
    const tag = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!tag) return;
    if (defaultDescription === null) defaultDescription = tag.content;
    tag.content = meta?.description || defaultDescription;
  }, [pathname, t]);
  return null;
}

function FullScreenLoader() {
  const { t } = useLanguage();
  // The server sleeps when nobody has used the site for a while and then takes up to half a minute to wake: say so instead of showing a bare spinner.
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), 4000);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <div style={{ height: '100vh', flexDirection: 'column', gap: 18, textAlign: 'center', padding: 24 }} className="flex-center">
      <div className="spinner" />
      {slow && (
        <div role="status" style={{ maxWidth: 360 }}>
          <p style={{ fontWeight: 700, margin: 0 }}>{t('common.waking')}</p>
          <p className="muted" style={{ margin: '4px 0 0', fontSize: 14 }}>{t('common.wakingHint')}</p>
        </div>
      )}
    </div>
  );
}

function ProtectedLayout() {
  const { user, loading } = useAuth();
  const { t } = useLanguage();
  const { pathname } = useLocation();
  const { siteOn, isOn } = useFeatures();
  if (loading) return <FullScreenLoader />;
  // A visitor who isn't signed in lands on the public landing page at "/"; any other private URL still goes to login.
  if (!user)
    return pathname === '/' ? (
      <Suspense fallback={<FullScreenLoader />}>
        <LandingPage />
      </Suspense>
    ) : (
      <Navigate to="/login" replace />
    );
  // A Google sign-up has to give its name / school / grade (and a teacher's ID) before anything else.
  if (user.profileComplete === false) return <CompleteProfilePage />;
  // The admin has closed the whole site for this kind of account (maintenance): only the notice. An admin is never shut out.
  if (!siteOn && user.role !== 'admin') return <SiteClosed />;
  // Reels is a full-viewport, TikTok-style feed (see ReelsPage's own negative-margin/100vh
  // sizing) -- a footer peeking in below it would just reintroduce the page scroll that
  // sizing is specifically trying to avoid, and a persistent footer has no place in an
  // immersive video feed anyway.
  const hideFooter = pathname === '/reels';
  return (
    <div className="app-shell">
      <RankSky />
      <Sidebar />
      <div className="app-content-col">
        <main className="app-main">
          <WarningModal />
          <AdminMessageModal />
          <PointsNoticeModal />
          {/* A page's chunk can fail to download (offline, or a stale filename after a redeploy) -- show an
              error here instead of letting the rejected lazy import blank the whole app. */}
          <PageBoundary
            key={pathname}
            fallback={(reload) => (
              <div className="form-error-banner" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                <span>{t('messages.loadError')}</span>
                <button type="button" className="btn btn-secondary" onClick={reload}>
                  {t('messages.reload')}
                </button>
              </div>
            )}
          >
            <Suspense fallback={<div className="empty-state"><div className="spinner" /></div>}>
              <Outlet />
            </Suspense>
          </PageBoundary>
        </main>
        {!hideFooter && <Footer />}
      </div>
      <QuickMenu />
      <GuideHost />
      {/* Double points, friend challenges and the level pop-outs are all about student XP: a teacher earns none (backend lib/xp.ts) and the
          server refuses them the challenges, so these would only poll for nothing. */}
      {user.role === 'student' && isOn('reels') && <DoublePointsNotification />}
      {user.role === 'student' && isOn('challenges') && <ChallengeHost />}
      {user.role === 'student' && <RankMilestonePopup />}
      {/* Certificates are only ever issued to students/teachers (routes/admin.ts rejects
          admin recipients), so there's nothing for an admin account to ever be announced. */}
      {user.role !== 'admin' && <CertificateAwardPopup />}
      <RankDemotion />
    </div>
  );
}

// Students and teachers still land straight on Reels right after signing in (see PublicOnlyLayout below) —
// but "/" itself, and the sidebar's Home icon that points there, needs to be a real, distinct
// homepage to navigate back to, not just another way to reach Reels. Admin has no gameplay
// home at all — its whole account exists to manage other accounts, so "/" just forwards
// straight to the admin panel.
function RoleHome() {
  const { user } = useAuth();
  if (user?.role === 'admin') return <Navigate to="/admin" replace />;
  return <HomePage />; // students and teachers share the home page; it shows a teacher no student progress
}

/** Gates the wrapped routes to teacher accounts only — a signed-in student who
 * navigates here is bounced back to Home. Reels/Worksheets/Leaderboard/Friends are
 * shared by both account types, each page showing a teacher their own side of it (a
 * teacher makes the lessons and worksheets that students watch and solve); the two
 * games are students only (StudentOnly below). */
function TeacherOnly() {
  const { user } = useAuth();
  if (user?.role !== 'teacher') return <Navigate to="/" replace />;
  return <Outlet />;
}

/** The Adventure Map and the Quarry are games students play for XP: a teacher is a content creator, not a player (the backend refuses
 * them /api/map and /api/craft too), so a typed-in URL goes back to Home. */
function StudentOnly() {
  const { user } = useAuth();
  if (user?.role !== 'student') return <Navigate to="/" replace />;
  return <Outlet />;
}

/** A page the admin can switch off (admin panel > Features): while it is off for this kind of account the page shows a "closed for now" notice instead. */
function FeatureGate({ feature }: { feature: FeatureKey }) {
  const { isOn } = useFeatures();
  if (!isOn(feature)) return <FeatureClosed />;
  return <Outlet />;
}

/** Gates the admin panel to admin accounts only. Unlike a teacher, admin has none of the
 * shared pages at all -- there's nothing else on the site for it to fall back to besides "/",
 * which itself just forwards an admin back here (see RoleHome above). */
function AdminOnly() {
  const { user } = useAuth();
  if (user?.role !== 'admin') return <Navigate to="/" replace />;
  return <Outlet />;
}

/** Admin has no gameplay surface (see AdminOnly): a gameplay URL typed by hand sends it back to
 * the panel, so an admin can't earn XP or appear on the student leaderboard. */
function NoAdmin() {
  const { user } = useAuth();
  if (user?.role === 'admin') return <Navigate to="/admin" replace />;
  return <Outlet />;
}

// Admin has no XP/level/rank of its own -- its account exists purely to manage other
// accounts, so its own profile page (reachable from QuickMenu) forwards straight to the
// user list it actually wants, same as RoleHome does for "/".
function ProfileHome() {
  const { user } = useAuth();
  if (user?.role === 'admin') return <Navigate to="/admin" replace />;
  return <ProfilePage />;
}

function PublicOnlyLayout() {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  // First page after signing in: students and teachers land on Reels, admins land on the admin panel.
  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/reels'} replace />;
  return (
    <div style={{ position: 'relative' }}>
      <div className="flex gap-sm" style={{ position: 'absolute', top: 16, insetInlineEnd: 16, zIndex: 10 }}>
        <ThemeToggle />
        <LanguageToggle />
      </div>
      <Outlet />
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <LanguageProvider>
          <DialogProvider>
          <OfflineBar />
          <AuthProvider>
           <FeaturesProvider>
            <RankAura />
            <IntroSplash />
            <PageviewTracker />
            <PageMeta />
            <ScrollToTop />
            <Routes>
              {/* Public regardless of auth state — a visitor should be able to read these before ever signing up. */}
              <Route path="/privacy" element={<PrivacyPolicyPage />} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="/cookies" element={<CookiePolicyPage />} />
              <Route
                path="/welcome"
                element={
                  <Suspense fallback={<FullScreenLoader />}>
                    <LandingPage />
                  </Suspense>
                }
              />
              {MapPreviewPage && (
                <Route
                  path="/dev/map3d"
                  element={
                    <Suspense fallback={null}>
                      <MapPreviewPage />
                    </Suspense>
                  }
                />
              )}
              {AnimalPreviewPage && (
                <Route
                  path="/dev/animals"
                  element={
                    <Suspense fallback={null}>
                      <AnimalPreviewPage />
                    </Suspense>
                  }
                />
              )}

              <Route element={<PublicOnlyLayout />}>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/signup" element={<SignupPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/verify-email" element={<VerifyEmailPage />} />
              </Route>

              <Route element={<ProtectedLayout />}>
                <Route path="/" element={<RoleHome />} />
                <Route element={<NoAdmin />}>
                  <Route element={<FeatureGate feature="reels" />}>
                    <Route path="/reels" element={<ReelsPage />} />
                  </Route>
                  <Route element={<StudentOnly />}>
                    <Route element={<FeatureGate feature="map" />}>
                      <Route path="/map" element={<LevelGate feature="map"><MapPage /></LevelGate>} />
                    </Route>
                    <Route element={<FeatureGate feature="craft" />}>
                      <Route path="/craft" element={<LevelGate feature="quarry"><CraftPage /></LevelGate>} />
                    </Route>
                  </Route>
                  <Route element={<FeatureGate feature="worksheets" />}>
                    <Route path="/worksheets" element={<WorksheetsPage />} />
                  </Route>
                  <Route element={<FeatureGate feature="leaderboard" />}>
                    <Route path="/leaderboard" element={<LevelGate feature="leaderboard"><LeaderboardPage /></LevelGate>} />
                  </Route>
                  <Route element={<FeatureGate feature="friends" />}>
                    <Route path="/friends" element={<FriendsPage />} />
                  </Route>
                </Route>
                <Route element={<TeacherOnly />}>
                  <Route element={<FeatureGate feature="teacher_upload" />}>
                    <Route path="/teacher/reels" element={<TeacherReelsPage />} />
                  </Route>
                </Route>
                <Route element={<AdminOnly />}>
                  <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
                  <Route path="/admin/:tab" element={<AdminPage />} />
                </Route>
                <Route path="/password" element={<ChangePasswordPage />} />
                <Route path="/profile" element={<ProfileHome />} />
                <Route path="/profile/:username" element={<ProfilePage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            <CookieConsentBanner />
           </FeaturesProvider>
          </AuthProvider>
          </DialogProvider>
        </LanguageProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
