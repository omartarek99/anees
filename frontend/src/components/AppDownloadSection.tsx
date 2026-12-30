import { useState } from 'react';
import { RiAppleFill, RiAndroidFill } from '@remixicon/react';
import { useLanguage } from '../lib/language-context';
import { useInstallApp } from '../lib/pwa';

type Platform = 'ios' | 'android';

/** "Get the app" block at the bottom of the landing page: one button for iPhone and one for Android.
 * Both put the site on the home screen as a shortcut: Android opens Chrome's install dialog in one tap (or shows the
 * "Add to Home screen" steps), iPhone shows the Share -> "Add to Home Screen" steps. The visitor's own platform opens by default. Hidden once
 * the site is already running as an installed app. */
export function AppDownloadSection() {
  const { t } = useLanguage();
  const { ios, android, installed, install } = useInstallApp();
  const [open, setOpen] = useState<Platform | null>(ios ? 'ios' : android ? 'android' : null);
  if (installed) return null;

  async function onAndroid() {
    // Same idea as the iPhone: the site goes on the home screen as a shortcut (no file to download). Chrome's own "Add to Home screen"
    // dialog opens when it has offered one; otherwise the short manual steps appear under the buttons.
    if (await install()) {
      setOpen(null);
      return;
    }
    setOpen('android');
  }

  const steps = open && { title: t(`pwa.${open}Title`), text: t(`pwa.${open}Steps`) };

  return (
    <section className="landing-app" id="app" aria-label={t('landing.appTag')}>
      <div className="landing-app-inner">
        <img className="landing-app-logo" src="/icons/logo-mark.webp" alt="" width={112} height={112} loading="lazy" decoding="async" />
        <div className="landing-app-copy">
          <p className="landing-tag">{t('landing.appTag')}</p>
          <div className="landing-store-row">
            <button
              type="button"
              className="landing-store-btn"
              aria-expanded={open === 'ios'}
              onClick={() => setOpen((p) => (p === 'ios' ? null : 'ios'))}
            >
              <RiAppleFill size={30} aria-hidden />
              <span>
                <small>{t('pwa.installOn')}</small>
                <strong>{t('pwa.iphone')}</strong>
              </span>
            </button>
            <button type="button" className="landing-store-btn" aria-expanded={open === 'android'} onClick={onAndroid}>
              <RiAndroidFill size={30} aria-hidden />
              <span>
                <small>{t('pwa.installOn')}</small>
                <strong>{t('pwa.android')}</strong>
              </span>
            </button>
          </div>
          {steps && (
            <div className="landing-app-steps" role="note">
              <h3>{steps.title}</h3>
              <p>{steps.text}</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
