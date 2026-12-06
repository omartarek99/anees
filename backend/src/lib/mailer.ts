import { FRONTEND_ORIGIN } from './config.js';
import { firebaseSendVerificationEmail } from './firebase.js';
import { getFirebaseAdminAuth, loadServiceAccount } from './firebaseAdmin.js';
import { recordIssue } from './diagnostics.js';
import { takeEmail } from './spendGuard.js';

// Hosting dashboards / "Add from .env" sometimes leave stray spaces or wrapping quotes on pasted
// values -- an EMAIL_FROM of "Anees <no-reply@...>" WITH the quotes makes Resend reject every send.
const clean = (v: string | undefined) => v?.trim().replace(/^(['"])(.*)\1$/, '$2').trim();
const RESEND_API_KEY = clean(process.env.RESEND_API_KEY);
// e.g.  Anees <no-reply@your-domain.com>  -- the domain must be verified in Resend.
// A "<no-reply@x.com>" with the name part lost in a paste is rejected by Resend ("Invalid from field");
// the bare address is valid, so drop the brackets.
const EMAIL_FROM = clean(process.env.EMAIL_FROM)?.replace(/^<([^<>]+)>$/, '$1');
const EMAIL_REPLY_TO = clean(process.env.EMAIL_REPLY_TO);

const resendConfigured = !!(RESEND_API_KEY && EMAIL_FROM);

if (!resendConfigured) {
  console.warn(
    '[mail] RESEND_API_KEY / EMAIL_FROM not set (see README) -- verification emails are sent by ' +
      "Firebase's default template (often lands in spam)."
  );
}

// Say at startup which verification method is in effect. It needs BOTH Resend and a usable Firebase
// admin key, and a half-working setup otherwise just silently falls back to Firebase's link email.
if (resendConfigured) {
  // Not secrets: the sender address and the key's length/prefix, to spot a mangled paste.
  console.log(`[mail] Resend sender: ${JSON.stringify(EMAIL_FROM)} | API key: ${RESEND_API_KEY!.length} chars, starts with "${RESEND_API_KEY!.slice(0, 3)}"`);
  const key = loadServiceAccount();
  console.log(
    key.ok
      ? `[mail] Verification by 6-digit code is ON (Resend + Firebase admin key from ${key.source}, project ${key.account.project_id}).`
      : `[mail] Verification by 6-digit code is OFF -- Resend is set, but the Firebase admin key is unusable: ${key.reason}. Sending Firebase's link email instead.`
  );
}

export type SendResult = { ok: true } | { ok: false; error: string };
type EmailContent = { subject: string; html: string; text: string };

function verificationContent(link: string, lang: 'ar' | 'en'): EmailContent {
  if (lang === 'ar') {
    return {
      subject: 'فعّل حسابك في أنيس',
      html: `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;background:#f6f1ea;padding:24px">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px;border:1px solid #eadfd2">
    <h1 style="color:#8a1538;margin:0 0 12px;font-size:24px">أنيس 🦅</h1>
    <p style="font-size:16px;color:#222">مرحبًا،</p>
    <p style="font-size:16px;color:#222;line-height:1.7">شكرًا لتسجيلك في منصة أنيس التعليمية. اضغط على الزر التالي لتفعيل حسابك:</p>
    <p style="text-align:center;margin:26px 0"><a href="${link}" style="display:inline-block;background:#8a1538;color:#ffffff;padding:13px 32px;border-radius:12px;text-decoration:none;font-weight:bold;font-size:16px">تفعيل الحساب</a></p>
    <p style="font-size:13px;color:#666;line-height:1.7">إذا لم يعمل الزر، انسخ الرابط التالي والصقه في المتصفح:<br><span dir="ltr" style="word-break:break-all;color:#8a1538">${link}</span></p>
    <p style="font-size:13px;color:#666">إذا لم تطلب إنشاء هذا الحساب، يمكنك تجاهل هذه الرسالة.</p>
  </div>
</div>`,
      text: `مرحبًا،\n\nشكرًا لتسجيلك في منصة أنيس. لتفعيل حسابك افتح هذا الرابط:\n${link}\n\nإذا لم تطلب إنشاء هذا الحساب، يمكنك تجاهل هذه الرسالة.`,
    };
  }
  return {
    subject: 'Verify your Anees account',
    html: `<div style="font-family:Arial,Helvetica,sans-serif;background:#f6f1ea;padding:24px">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px;border:1px solid #eadfd2">
    <h1 style="color:#8a1538;margin:0 0 12px;font-size:24px">Anees 🦅</h1>
    <p style="font-size:16px;color:#222">Hello,</p>
    <p style="font-size:16px;color:#222;line-height:1.6">Thanks for joining Anees, the learning platform. Click the button below to activate your account:</p>
    <p style="text-align:center;margin:26px 0"><a href="${link}" style="display:inline-block;background:#8a1538;color:#ffffff;padding:13px 32px;border-radius:12px;text-decoration:none;font-weight:bold;font-size:16px">Verify my account</a></p>
    <p style="font-size:13px;color:#666;line-height:1.6">If the button doesn't work, copy and paste this link into your browser:<br><span style="word-break:break-all;color:#8a1538">${link}</span></p>
    <p style="font-size:13px;color:#666">If you didn't create this account, you can ignore this email.</p>
  </div>
</div>`,
    text: `Hello,\n\nThanks for joining Anees. To activate your account open this link:\n${link}\n\nIf you didn't create this account, you can ignore this email.`,
  };
}

/** The 6-digit-code version of the verification email (the code is typed on the site). */
function otpContent(code: string, lang: 'ar' | 'en'): EmailContent {
  const codeBox = `<p dir="ltr" style="text-align:center;margin:26px 0"><span style="display:inline-block;background:#f6f1ea;border:2px dashed #8a1538;border-radius:14px;padding:14px 26px;font-family:Consolas,Menlo,monospace;font-size:36px;font-weight:bold;letter-spacing:10px;color:#8a1538">${code}</span></p>`;
  if (lang === 'ar') {
    return {
      subject: `رمز التفعيل: ${code}`,
      html: `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;background:#f6f1ea;padding:24px">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px;border:1px solid #eadfd2">
    <h1 style="color:#8a1538;margin:0 0 12px;font-size:24px">أنيس 🦅</h1>
    <p style="font-size:16px;color:#222">مرحبًا،</p>
    <p style="font-size:16px;color:#222;line-height:1.7">شكرًا لتسجيلك في منصة أنيس. أدخل رمز التفعيل التالي في صفحة التسجيل لتفعيل حسابك:</p>
    ${codeBox}
    <p style="font-size:13px;color:#666;line-height:1.7">الرمز صالح لمدة 10 دقائق. لا تشاركه مع أحد.</p>
    <p style="font-size:13px;color:#666">إذا لم تطلب إنشاء هذا الحساب، يمكنك تجاهل هذه الرسالة.</p>
  </div>
</div>`,
      text: `مرحبًا،\n\nرمز تفعيل حسابك في أنيس: ${code}\n\nأدخله في صفحة التسجيل. الرمز صالح لمدة 10 دقائق، ولا تشاركه مع أحد.\n\nإذا لم تطلب إنشاء هذا الحساب، يمكنك تجاهل هذه الرسالة.`,
    };
  }
  return {
    subject: `Your Anees verification code: ${code}`,
    html: `<div style="font-family:Arial,Helvetica,sans-serif;background:#f6f1ea;padding:24px">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px;border:1px solid #eadfd2">
    <h1 style="color:#8a1538;margin:0 0 12px;font-size:24px">Anees 🦅</h1>
    <p style="font-size:16px;color:#222">Hello,</p>
    <p style="font-size:16px;color:#222;line-height:1.6">Thanks for joining Anees. Enter this code on the sign-up page to activate your account:</p>
    ${codeBox}
    <p style="font-size:13px;color:#666;line-height:1.6">The code is valid for 10 minutes. Don't share it with anyone.</p>
    <p style="font-size:13px;color:#666">If you didn't create this account, you can ignore this email.</p>
  </div>
</div>`,
    text: `Hello,\n\nYour Anees verification code: ${code}\n\nEnter it on the sign-up page. It is valid for 10 minutes. Don't share it with anyone.\n\nIf you didn't create this account, you can ignore this email.`,
  };
}

/** The "reset your password" email: same look as the verification email, with the code in a box. */
function resetOtpContent(code: string, lang: 'ar' | 'en'): EmailContent {
  const codeBox = `<p dir="ltr" style="text-align:center;margin:26px 0"><span style="display:inline-block;background:#f6f1ea;border:2px dashed #8a1538;border-radius:14px;padding:14px 26px;font-family:Consolas,Menlo,monospace;font-size:36px;font-weight:bold;letter-spacing:10px;color:#8a1538">${code}</span></p>`;
  if (lang === 'ar') {
    return {
      subject: `رمز إعادة تعيين كلمة المرور: ${code}`,
      html: `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;background:#f6f1ea;padding:24px">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px;border:1px solid #eadfd2">
    <h1 style="color:#8a1538;margin:0 0 12px;font-size:24px">أنيس 🦅</h1>
    <p style="font-size:16px;color:#222">مرحبًا،</p>
    <p style="font-size:16px;color:#222;line-height:1.7">وصلنا طلب لإعادة تعيين كلمة مرور حسابك في أنيس. أدخل الرمز التالي في صفحة إعادة التعيين ثم اختر كلمة مرور جديدة:</p>
    ${codeBox}
    <p style="font-size:13px;color:#666;line-height:1.7">الرمز صالح لمدة 10 دقائق. لا تشاركه مع أحد، فلن نطلبه منك أبدًا.</p>
    <p style="font-size:13px;color:#666">إذا لم تطلب ذلك، تجاهل هذه الرسالة وستبقى كلمة مرورك كما هي.</p>
  </div>
</div>`,
      text: `مرحبًا،\n\nرمز إعادة تعيين كلمة مرور حسابك في أنيس: ${code}\n\nأدخله في صفحة إعادة التعيين. الرمز صالح لمدة 10 دقائق، ولا تشاركه مع أحد.\n\nإذا لم تطلب ذلك، تجاهل هذه الرسالة وستبقى كلمة مرورك كما هي.`,
    };
  }
  return {
    subject: `Your Anees password reset code: ${code}`,
    html: `<div style="font-family:Arial,Helvetica,sans-serif;background:#f6f1ea;padding:24px">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px;border:1px solid #eadfd2">
    <h1 style="color:#8a1538;margin:0 0 12px;font-size:24px">Anees 🦅</h1>
    <p style="font-size:16px;color:#222">Hello,</p>
    <p style="font-size:16px;color:#222;line-height:1.6">We received a request to reset the password of your Anees account. Enter this code on the reset page, then choose a new password:</p>
    ${codeBox}
    <p style="font-size:13px;color:#666;line-height:1.6">The code is valid for 10 minutes. Don't share it with anyone -- we will never ask you for it.</p>
    <p style="font-size:13px;color:#666">If you didn't ask for this, ignore this email and your password stays the same.</p>
  </div>
</div>`,
    text: `Hello,\n\nYour Anees password reset code: ${code}\n\nEnter it on the reset page. It is valid for 10 minutes. Don't share it with anyone.\n\nIf you didn't ask for this, ignore this email and your password stays the same.`,
  };
}

async function postToResend(to: string, { subject, html, text }: EmailContent, essential = false): Promise<SendResult> {
  // today's emails for the site, or this address's for the hour, are used up (lib/spendGuard.ts)
  if (!takeEmail(to, essential)) return { ok: false, error: 'EMAIL_LIMIT' };
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${RESEND_API_KEY}` },
      signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({
        from: EMAIL_FROM,
        to: [to],
        subject,
        html,
        text,
        ...(EMAIL_REPLY_TO ? { reply_to: EMAIL_REPLY_TO } : {}),
      }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { message?: string } | null;
      recordIssue('resend', `HTTP ${res.status}: ${body?.message ?? 'unknown error'}`);
      return { ok: false, error: `RESEND_${res.status}: ${body?.message ?? 'unknown error'}` };
    }
    return { ok: true };
  } catch (err) {
    recordIssue('resend', `network: ${err instanceof Error ? err.message : String(err)}`);
    return { ok: false, error: `RESEND_NETWORK: ${err instanceof Error ? err.message : String(err)}` };
  }
}

/** Whether verification can use a typed 6-digit code: needs Resend (to deliver it) and the
 * Firebase service account (to mark the Firebase user verified afterwards). Otherwise the
 * app keeps using the verification link. */
export async function otpDeliveryAvailable(): Promise<boolean> {
  return resendConfigured && !!(await getFirebaseAdminAuth());
}

export function sendResetOtpEmail(to: string, code: string, lang: 'ar' | 'en'): Promise<SendResult> {
  return postToResend(to, resetOtpContent(code, lang));
}

export function sendOtpEmail(to: string, code: string, lang: 'ar' | 'en'): Promise<SendResult> {
  return postToResend(to, otpContent(code, lang));
}

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The email that delivers a certificate: its picture and a button to the profile, in Arabic and then English. */
function certificateContent(title: string, imageUrl: string): EmailContent {
  const picture = escapeHtml(imageUrl.startsWith('/') ? `${FRONTEND_ORIGIN}${imageUrl}` : imageUrl);
  const profile = `${FRONTEND_ORIGIN}/profile`;
  const name = escapeHtml(title);
  const button = (label: string) =>
    `<p style="text-align:center;margin:20px 0"><a href="${profile}" style="display:inline-block;background:#8a1538;color:#ffffff;padding:12px 28px;border-radius:12px;text-decoration:none;font-weight:bold;font-size:15px">${label}</a></p>`;
  return {
    subject: 'شهادتك من أنيس · Your Anees certificate',
    html: `<div style="font-family:Tahoma,Arial,sans-serif;background:#f6f1ea;padding:24px">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px;border:1px solid #eadfd2;text-align:center">
    <h1 style="color:#8a1538;margin:0 0 12px;font-size:24px">أنيس · Anees 🦅</h1>
    <p dir="rtl" style="font-size:16px;color:#222;line-height:1.7">مبروك! حصلتَ على شهادة جديدة:</p>
    <p style="font-size:18px;font-weight:bold;color:#8a1538;margin:6px 0">${name}</p>
    <img src="${picture}" alt="${name}" width="240" style="max-width:100%;height:auto;margin:14px auto;display:block">
    <p style="font-size:16px;color:#222;line-height:1.6">Congratulations! You earned a new certificate.</p>
    ${button('عرض شهادتي · View my certificate')}
    <p style="font-size:13px;color:#666;line-height:1.6">تجدها دائمًا في ملفك الشخصي · You can always find it on your profile.</p>
  </div>
</div>`,
    text: `مبروك! حصلتَ على شهادة جديدة: ${title}\nCongratulations! You earned a new certificate: ${title}\n\n${profile}`,
  };
}

/** Sends a certificate to its owner. Needs Resend (RESEND_API_KEY + EMAIL_FROM); without it nothing is sent. */
export function sendCertificateEmail(to: string, title: string, imageUrl: string): Promise<SendResult> {
  if (!resendConfigured) return Promise.resolve({ ok: false, error: 'RESEND_NOT_CONFIGURED' });
  return postToResend(to, certificateContent(title, imageUrl));
}

/** An admin's sign-in code (lib/adminLoginCode.ts), in Arabic and then English. Needs Resend; without it nothing is sent. */
export function sendAdminCodeEmail(to: string, code: string): Promise<SendResult> {
  if (!resendConfigured) return Promise.resolve({ ok: false, error: 'RESEND_NOT_CONFIGURED' });
  const box = `<p dir="ltr" style="text-align:center;margin:22px 0"><span style="display:inline-block;background:#f6f1ea;border:2px dashed #8a1538;border-radius:14px;padding:14px 26px;font-family:Consolas,Menlo,monospace;font-size:36px;font-weight:bold;letter-spacing:10px;color:#8a1538">${code}</span></p>`;
  return postToResend(to, {
    subject: `Anees admin sign-in code: ${code}`,
    html: `<div style="font-family:Tahoma,Arial,sans-serif;background:#f6f1ea;padding:24px">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px;border:1px solid #eadfd2">
    <h1 style="color:#8a1538;margin:0 0 12px;font-size:24px">Anees 🦅</h1>
    <p dir="rtl" style="font-size:16px;color:#222;line-height:1.7">رمز الدخول إلى حساب المشرف. صالح لمدة 10 دقائق ولمرة واحدة. إذا لم تحاول الدخول الآن فغيّر كلمة المرور فورًا.</p>
    <p style="font-size:16px;color:#222;line-height:1.6">Your admin sign-in code. It works once, for 10 minutes. If you did not just try to sign in, change the password now.</p>
    ${box}
  </div>
</div>`,
    text: `رمز الدخول إلى حساب المشرف: ${code}\nصالح لمدة 10 دقائق. إذا لم تحاول الدخول الآن فغيّر كلمة المرور فورًا.\n\nYour Anees admin sign-in code: ${code}\nIt works once, for 10 minutes. If you did not just try to sign in, change the password now.`,
  }, true);
}

/** Sends the account-verification LINK email.
 *
 * With Resend configured (RESEND_API_KEY + EMAIL_FROM) and a Firebase service account available,
 * Firebase only creates the one-time code and WE email it from our own verified domain, with a
 * link straight to this site's /verify-email page (which confirms the code and logs the user in).
 * Otherwise it falls back to Firebase's own (non-customisable) email, exactly as before. */
export async function sendVerificationEmail(opts: {
  email: string;
  idToken: string;
  lang: 'ar' | 'en';
}): Promise<SendResult> {
  if (resendConfigured) {
    const auth = await getFirebaseAdminAuth();
    if (auth) {
      try {
        const firebaseLink = await auth.generateEmailVerificationLink(opts.email);
        const oobCode = new URL(firebaseLink).searchParams.get('oobCode');
        if (!oobCode) return { ok: false, error: 'NO_OOB_CODE' };
        return postToResend(opts.email, verificationContent(`${FRONTEND_ORIGIN}/verify-email?oobCode=${encodeURIComponent(oobCode)}`, opts.lang));
      } catch (err) {
        return { ok: false, error: `LINK_GENERATION: ${err instanceof Error ? err.message : String(err)}` };
      }
    }
    console.warn("[mail] Resend is configured but there is no Firebase service account -- using Firebase's own email instead.");
  }
  return firebaseSendVerificationEmail(opts.idToken, `${FRONTEND_ORIGIN}/verify-email`, opts.lang);
}

/** What the admin diagnostics page shows about email: settings (never the secrets themselves). */
export async function mailStatus() {
  const key = loadServiceAccount();
  return {
    resendConfigured,
    sender: EMAIL_FROM ?? null,
    resendKeyLength: RESEND_API_KEY?.length ?? 0,
    resendKeyPrefix: RESEND_API_KEY?.slice(0, 3) ?? null,
    firebaseAdminKey: key.ok ? { loaded: true, source: key.source, project: key.account.project_id } : { loaded: false, reason: key.reason },
    codeVerificationAvailable: await otpDeliveryAvailable(),
    frontendOrigin: FRONTEND_ORIGIN,
  };
}
