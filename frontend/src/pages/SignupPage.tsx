import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useAuth, type Role } from '../lib/auth-context';
import { ApiError } from '../lib/api';
import { useLanguage } from '../lib/language-context';
import { localePath } from '../lib/locale';
import { translateApiError } from '../lib/i18n';
import { AuthShell } from '../components/AuthShell';
import { OtpVerifyForm } from '../components/OtpVerifyForm';
import { PasswordRules } from '../components/PasswordRules';
import { isStrongPassword, passwordMin } from '../lib/password';
import { useFeatures } from '../lib/features-context';
import { TEACHER_SUBJECTS } from '../lib/teacherSubjects';
import { GoogleSignInButton } from '../components/GoogleSignInButton';

/** "By signing up you agree to our Terms and Privacy Policy" with the two names as real links —
 * split on the {terms}/{privacy} placeholders since t() only returns plain text. */
function SignupConsent() {
  const { t, lang } = useLanguage();
  const [before, rest] = t('legal.signupConsent').split('{terms}');
  const [middle, after] = rest.split('{privacy}');
  return (
    <p className="muted" style={{ fontSize: 12.5, marginTop: -6, marginBottom: 16 }}>
      {before}
      <Link to={localePath('/terms', lang)} target="_blank" rel="noopener">
        {t('legal.terms')}
      </Link>
      {middle}
      <Link to={localePath('/privacy', lang)} target="_blank" rel="noopener">
        {t('legal.privacy')}
      </Link>
      {after}
    </p>
  );
}

export function SignupPage() {
  const { signup, resendVerification } = useAuth();
  const { t, lang } = useLanguage();
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const avatarKey = 'owl'; // no picture choice at signup: everyone starts as the owl and changes it later on the profile
  const [role, setRole] = useState<Role>('student');
  // The admin can close new sign-ups for students and/or teachers (admin panel > Features): a closed kind is greyed out, and if both are closed the form is replaced by a notice.
  const { signupOn } = useFeatures();
  const studentOpen = signupOn('student');
  const teacherOpen = signupOn('teacher');
  useEffect(() => {
    if (role === 'student' && !studentOpen && teacherOpen) setRole('teacher');
    else if (role === 'teacher' && !teacherOpen && studentOpen) setRole('student');
  }, [role, studentOpen, teacherOpen]);
  const [grade, setGrade] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [teacherSubject, setTeacherSubject] = useState('');
  // Honeypot -- real students never see or fill this (positioned off-screen below), so a
  // non-empty value here means a bot filled every field it found. See schemas.ts's
  // matching `website` check for what happens if it isn't blank.
  const [website, setWebsite] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [pendingIdToken, setPendingIdToken] = useState<string | null>(null);
  const [pendingMethod, setPendingMethod] = useState<'otp' | 'link'>('link');
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);
  // The banner sits at the top of a long form but the submit button is at the bottom (on a
  // phone it would otherwise look like nothing happened), so bring it into view.
  const errorRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [error]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!isStrongPassword(password, passwordMin(role))) {
      setError(t('auth.passwordWeak'));
      return;
    }
    // The input's minLength counts spaces, so '  ' passes the browser check -- the server trims it away.
    if (schoolName.trim().length < 2) {
      setError(t('auth.schoolInvalid'));
      return;
    }
    setSubmitting(true);
    try {
      const result = await signup({
        username,
        email,
        password,
        displayName: displayName.trim(),
        avatarKey,
        role,
        grade: role === 'student' ? Number(grade) : undefined,
        schoolName: schoolName.trim(),
        teacherSubject: role === 'teacher' ? teacherSubject : undefined,
        website,
        lang: lang === 'ar' ? 'ar' : 'en',
      });
      setPendingEmail(result.email);
      setPendingIdToken(result.idToken);
      setPendingMethod(result.method);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Something went wrong. Please try again.';
      setError(translateApiError(lang, message));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    if (!pendingIdToken) return;
    setResending(true);
    setResent(false);
    try {
      await resendVerification(pendingIdToken, lang === 'ar' ? 'ar' : 'en');
      setResent(true);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Something went wrong. Please try again.';
      setError(translateApiError(lang, message));
    } finally {
      setResending(false);
    }
  }

  if (pendingEmail && pendingMethod === 'otp' && pendingIdToken) {
    return (
      <AuthShell title={t('auth.otpTitle')} subtitle={t('auth.otpSubtitle', { email: pendingEmail })}>
        <OtpVerifyForm idToken={pendingIdToken} />
        <p className="text-center muted" style={{ marginTop: 18 }}>
          <Link to={localePath('/login', lang)}>{t('auth.backToLogin')}</Link>
        </p>
      </AuthShell>
    );
  }

  if (pendingEmail) {
    return (
      <AuthShell title={t('auth.checkYourEmailTitle')} subtitle={t('auth.checkYourEmailBody', { email: pendingEmail })}>
        {error && <div className="form-error-banner">{error}</div>}
        <button className="btn btn-secondary btn-block" type="button" onClick={handleResend} disabled={resending}>
          {resending ? t('auth.resending') : t('auth.resendVerification')}
        </button>
        {resent && (
          <p className="text-center muted" style={{ marginTop: 12 }}>
            {t('auth.resendSent')}
          </p>
        )}
        <p className="text-center muted" style={{ marginTop: 18 }}>
          <Link to={localePath('/login', lang)}>{t('auth.backToLogin')}</Link>
        </p>
      </AuthShell>
    );
  }

  if (!studentOpen && !teacherOpen) {
    return (
      <AuthShell title={t('features.signupClosedTitle')} subtitle={t('features.signupClosedBody')}>
        <p className="text-center muted" style={{ marginTop: 18 }}>
          <Link to={localePath('/login', lang)}>{t('auth.backToLogin')}</Link>
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell wide title={t('auth.signupTitle')} subtitle={t(role === 'teacher' ? 'auth.signupSubtitleTeacher' : 'auth.signupSubtitle')}>
      <form onSubmit={handleSubmit}>
        <AnimatePresence>
          {error && (
            <m.div
              ref={errorRef}
              role="alert"
              className="form-error-banner"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              {error}
            </m.div>
          )}
        </AnimatePresence>

        <div className="field">
          <label id="signup-role">{t('auth.iAmA')}</label>
          <div role="group" aria-labelledby="signup-role" style={{ display: 'flex', gap: 10 }}>
            <button
              type="button"
              className={`btn ${role === 'student' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ flex: 1 }}
              disabled={!studentOpen}
              aria-pressed={role === 'student'}
              onClick={() => setRole('student')}
            >
              {t('auth.roleStudent')}
            </button>
            <button
              type="button"
              className={`btn ${role === 'teacher' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ flex: 1 }}
              disabled={!teacherOpen}
              aria-pressed={role === 'teacher'}
              onClick={() => setRole('teacher')}
            >
              {t('auth.roleTeacher')}
            </button>
          </div>
        </div>

        {/* Google: the role chosen above is used for a new account; name, school and grade (or the teacher's ID) are asked right after. */}
        <div className="field">
          <GoogleSignInButton label={t('auth.googleSignup')} role={role} onError={setError} />
          <div className="muted" style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 14, fontSize: 13 }}>
            <span style={{ flex: 1, height: 1, background: 'currentColor', opacity: 0.2 }} />
            {t('auth.google_or')}
            <span style={{ flex: 1, height: 1, background: 'currentColor', opacity: 0.2 }} />
          </div>
        </div>

        {/* Two columns: name | username, email | password (its checklist spans both), school | grade (students) or subject (teachers), then the teacher's ID. */}
        <div className="field-grid">
          <div className="field">
            <label htmlFor="displayName">{t('auth.name')}</label>
            <input
              id="displayName"
              data-rule="name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required
              minLength={2}
              maxLength={40}
              autoComplete="name"
            />
          </div>
          <div className="field">
            <label htmlFor="username">{t('auth.username')}</label>
            <input
              id="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              data-rule="username"
              minLength={3}
              maxLength={20}
              title={t('auth.usernameHint')}
              autoComplete="username"
            />
          </div>
          <div className="field">
            <label htmlFor="email">{t(role === 'teacher' ? 'auth.email' : 'auth.parentEmail')}</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              aria-describedby={role === 'student' ? 'email-hint' : undefined}
            />
            {/* The code goes to the parent, and the account starts only once it is entered: the parent's consent (backend lib/mailer.ts). */}
            {role === 'student' && (
              <p id="email-hint" className="muted" style={{ fontSize: 12.5, margin: '6px 0 0' }}>
                {t('auth.parentEmailHint')}
              </p>
            )}
          </div>
          <div className="field">
            <label htmlFor="password">{t('auth.password')}</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="new-password"
              aria-describedby="password-hint"
            />
          </div>
          <PasswordRules id="password-hint" value={password} min={passwordMin(role)} />

          {/* School + class (students) / subject taught + ID (teachers) come last, after the
              account basics above. */}
          <div className="field">
            <label htmlFor="schoolName">{t('auth.school')}</label>
            <input
              id="schoolName"
              data-rule="name"
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              required
              minLength={2}
              maxLength={80}
              placeholder={t('auth.schoolPlaceholder')}
              autoComplete="organization"
            />
          </div>
          <AnimatePresence initial={false}>
            {role === 'student' && (
              <m.div
                key="student-grade"
                className="field"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
              >
                <label htmlFor="grade">{t('auth.grade')}</label>
                {/* a list to pick from (and change at any time before sending), like the grade pickers on the profile and in the admin panel */}
                <select id="grade" value={grade} onChange={(e) => setGrade(e.target.value)} required title={t('auth.gradeHint')}>
                  <option value="" disabled>
                    {t('teacherReels.gradePlaceholder')}
                  </option>
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((g) => (
                    <option key={g} value={g}>
                      {t('teacherReels.gradeOption', { number: String(g) })}
                    </option>
                  ))}
                </select>
              </m.div>
            )}
            {role === 'teacher' && (
              <m.div
                key="teacher-subject"
                className="field"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
              >
                <label htmlFor="teacherSubject">{t('auth.teacherSubject')}</label>
                <select id="teacherSubject" value={teacherSubject} onChange={(e) => setTeacherSubject(e.target.value)} required>
                  <option value="" disabled>
                    {t('auth.teacherSubjectPlaceholder')}
                  </option>
                  {TEACHER_SUBJECTS.map((key) => (
                    <option key={key} value={key}>
                      {t(`auth.subject_${key}`)}
                    </option>
                  ))}
                </select>
              </m.div>
            )}
          </AnimatePresence>
        </div>
        {/* Honeypot -- invisible and unreachable by keyboard/AT for a real person (clipped to
            nothing, not display:none, since some bots specifically skip display:none fields),
            but a generic bot filling every input it finds fills this too. Kept inside the card
            via inset-inline-start instead of a huge negative `left`: in RTL, overflow to the
            left is scrollable, so left:-9999 made the Arabic page scroll ~10,000px sideways. */}
        <div
          style={{
            position: 'absolute',
            insetInlineStart: 0,
            width: 1,
            height: 1,
            overflow: 'hidden',
            clipPath: 'inset(50%)',
            opacity: 0,
            pointerEvents: 'none',
          }}
          aria-hidden="true"
        >
          <label htmlFor="website">Website</label>
          <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
        </div>
        <SignupConsent />
        <button className="btn btn-primary btn-block" type="submit" disabled={submitting}>
          {submitting ? t('auth.signingUp') : t('auth.signupButton')}
        </button>
      </form>
      <p className="text-center muted" style={{ marginTop: 18 }}>
        {t('auth.alreadyHaveAccount')} <Link to={localePath('/login', lang)}>{t('auth.login')}</Link>
      </p>
    </AuthShell>
  );
}
