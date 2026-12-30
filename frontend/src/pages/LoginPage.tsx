import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth-context';
import { ApiError } from '../lib/api';
import { useLanguage } from '../lib/language-context';
import { localePath } from '../lib/locale';
import { translateApiError } from '../lib/i18n';
import { AuthShell } from '../components/AuthShell';
import { OtpVerifyForm } from '../components/OtpVerifyForm';
import { GoogleSignInButton } from '../components/GoogleSignInButton';

const UNVERIFIED_ERROR = 'Please verify your email before logging in.';

export function LoginPage() {
  const { login, loginWithAdminCode, loginWithGoogle, resendVerification } = useAuth();
  const { t, lang } = useLanguage();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [rawError, setRawError] = useState<string | null>(null);
  const [bannedUntil, setBannedUntil] = useState<string | null>(null);
  const [unverifiedIdToken, setUnverifiedIdToken] = useState<string | null>(null);
  const [unverifiedMethod, setUnverifiedMethod] = useState<'otp' | 'link'>('link');
  // Set once a code has been emailed -- swaps the login form for the code-entry form.
  const [otpToken, setOtpToken] = useState<string | null>(null);
  // An admin's right password: the ticket waits for the emailed code (backend lib/adminLoginCode.ts).
  const [adminTicket, setAdminTicket] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);
  // A Google account we don't know yet: its token is kept while the person says whether they are a student or a teacher.
  const [googleToken, setGoogleToken] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setRawError(null);
    setBannedUntil(null);
    setUnverifiedIdToken(null);
    setResent(false);
    setSubmitting(true);
    try {
      const { ticket } = await login({ username, password });
      if (ticket) setAdminTicket(ticket);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Something went wrong. Please try again.';
      setError(translateApiError(lang, message));
      setRawError(message);
      if (err instanceof ApiError && err.status === 403) {
        const body = err.body as { idToken?: string; bannedUntil?: string; method?: 'otp' | 'link' } | null;
        if (body?.idToken) setUnverifiedIdToken(body.idToken);
        if (body?.method) setUnverifiedMethod(body.method);
        if (body?.bannedUntil) setBannedUntil(body.bannedUntil);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    if (!unverifiedIdToken) return;
    setResending(true);
    setResent(false);
    try {
      const result = await resendVerification(unverifiedIdToken, lang === 'ar' ? 'ar' : 'en');
      if (result.method === 'otp') setOtpToken(unverifiedIdToken);
      else setResent(true);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Something went wrong. Please try again.';
      setError(translateApiError(lang, message));
    } finally {
      setResending(false);
    }
  }

  async function chooseGoogleRole(role: 'student' | 'teacher') {
    if (!googleToken) return;
    setError(null);
    try {
      await loginWithGoogle(googleToken, role);
    } catch (err) {
      setGoogleToken(null);
      setError(translateApiError(lang, err instanceof ApiError ? err.message : 'Something went wrong. Please try again.'));
    }
  }

  if (googleToken) {
    return (
      <AuthShell title={t('auth.googleRoleTitle')} subtitle={t('auth.googleRoleSubtitle')}>
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={() => chooseGoogleRole('student')}>
            {t('auth.roleStudent')}
          </button>
          <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={() => chooseGoogleRole('teacher')}>
            {t('auth.roleTeacher')}
          </button>
        </div>
        <p className="text-center muted" style={{ marginTop: 18 }}>
          <a
            href={localePath('/login', lang)}
            onClick={(e) => {
              e.preventDefault();
              setGoogleToken(null);
            }}
          >
            {t('auth.backToLogin')}
          </a>
        </p>
      </AuthShell>
    );
  }

  if (adminTicket) {
    return (
      <AuthShell title={t('auth.otpTitle')} subtitle={t('auth.otpSubtitleLogin')}>
        <OtpVerifyForm idToken="" onVerify={(code) => loginWithAdminCode(adminTicket, code)} />
        <p className="text-center muted" style={{ marginTop: 18 }}>
          <a
            href={localePath('/login', lang)}
            onClick={(e) => {
              e.preventDefault();
              setAdminTicket(null);
            }}
          >
            {t('auth.backToLogin')}
          </a>
        </p>
      </AuthShell>
    );
  }

  if (otpToken) {
    return (
      <AuthShell title={t('auth.otpTitle')} subtitle={t('auth.otpSubtitleLogin')}>
        <OtpVerifyForm idToken={otpToken} />
        <p className="text-center muted" style={{ marginTop: 18 }}>
          <a
            href={localePath('/login', lang)}
            onClick={(e) => {
              e.preventDefault();
              setOtpToken(null);
            }}
          >
            {t('auth.backToLogin')}
          </a>
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell title={t('auth.loginTitle')} subtitle={t('auth.loginSubtitle')}>
      <form onSubmit={handleSubmit}>
        {error && (
          <div className="form-error-banner" role="alert">
            {error}
            {bannedUntil && ` (${new Date(bannedUntil).toLocaleString(lang === 'ar' ? 'ar' : 'en-US')})`}
          </div>
        )}
        {rawError === UNVERIFIED_ERROR && unverifiedIdToken && (
          <div className="field">
            <button className="btn btn-secondary btn-block" type="button" onClick={handleResend} disabled={resending}>
              {resending ? t('auth.resending') : t(unverifiedMethod === 'otp' ? 'auth.sendCode' : 'auth.resendVerification')}
            </button>
            {resent && (
              <p className="text-center muted" style={{ marginTop: 8 }}>
                {t('auth.resendSent')}
              </p>
            )}
          </div>
        )}
        <div className="field">
          <label htmlFor="username">{t('auth.username')}</label>
          <input
            id="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            required
          />
        </div>
        <div className="field">
          <label htmlFor="password">{t('auth.password')}</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </div>
        <p style={{ margin: '-4px 0 14px', fontSize: 13.5 }}>
          <Link to="/forgot-password">{t('auth.forgotPassword')}</Link>
        </p>
        <button className="btn btn-primary btn-block" type="submit" disabled={submitting}>
          {submitting ? t('auth.loggingIn') : t('auth.loginButton')}
        </button>
      </form>
      <div className="muted" style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '16px 0', fontSize: 13 }}>
        <span style={{ flex: 1, height: 1, background: 'currentColor', opacity: 0.2 }} />
        {t('auth.google_or')}
        <span style={{ flex: 1, height: 1, background: 'currentColor', opacity: 0.2 }} />
      </div>
      <GoogleSignInButton label={t('auth.googleLogin')} onNeedsRole={setGoogleToken} onError={setError} />
      <p className="text-center muted" style={{ marginTop: 18 }}>
        {t('auth.newHere')} <Link to={localePath('/signup', lang)}>{t('auth.createAccount')}</Link>
      </p>
    </AuthShell>
  );
}
