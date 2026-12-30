import { Link } from 'react-router-dom';
import { useLanguage } from '../lib/language-context';
import { localePath } from '../lib/locale';

export function Footer() {
  const { t, lang } = useLanguage();
  return (
    <footer className="flex-center gap-md muted" style={{ padding: '16px 12px 24px', fontSize: 13, flexWrap: 'wrap' }}>
      <Link to={localePath('/privacy', lang)} style={{ color: 'inherit', textDecoration: 'none' }}>
        {t('legal.privacy')}
      </Link>
      <Link to={localePath('/terms', lang)} style={{ color: 'inherit', textDecoration: 'none' }}>
        {t('legal.terms')}
      </Link>
      <Link to={localePath('/cookies', lang)} style={{ color: 'inherit', textDecoration: 'none' }}>
        {t('legal.cookies')}
      </Link>
      <span>{t('landing.copyright')}</span>
    </footer>
  );
}
