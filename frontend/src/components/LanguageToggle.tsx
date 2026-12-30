import { useLocation, useNavigate } from 'react-router-dom';
import { useLanguage } from '../lib/language-context';
import { localePath, splitLocale } from '../lib/locale';
import { LanguageSwitch } from './Switch';

export function LanguageToggle() {
  const { lang, setLang } = useLanguage();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const label = lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية';
  const next = lang === 'ar' ? 'en' : 'ar';
  const onClick = () => {
    setLang(next);
    // A public page has an address per language (lib/locale.ts): go to the other one. "/" is a signed-in person's home here.
    const { lang: pageLang, base } = splitLocale(pathname);
    if (pageLang && pathname !== '/') navigate(localePath(base, next) + search, { replace: true });
  };
  return (
    <button type="button" onClick={onClick} className="switch-btn" title={label} aria-label={label}>
      <LanguageSwitch />
    </button>
  );
}
