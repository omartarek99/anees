import { useEffect, useState } from 'react';
import { api, ApiError } from '../lib/api';
import { useLanguage } from '../lib/language-context';
import { useDialog } from '../lib/dialog';
import { pickText, translateApiError } from '../lib/i18n';
import { WorksheetEditor, type EditQuestion } from './WorksheetEditor';

type Summary = {
  id: number;
  subject: { key: string; name: string; nameAr: string | null };
  difficulty: 'easy' | 'medium' | 'hard';
  total: number;
  topic: string | null;
  video: { title: string; titleAr: string | null } | null;
  teacher: { name: string; username: string };
  createdAt: string;
  startedCount: number;
  solvedCount: number;
};

/** Admin: every worksheet a teacher sent to the students. Open one to read its questions and right answers, correct them (the same editor the teacher uses), or take it back. */
export function AdminSentWorksheetsPanel() {
  const { t, lang } = useLanguage();
  const { confirm } = useDialog();
  const [list, setList] = useState<Summary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);
  const [draft, setDraft] = useState<EditQuestion[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  function load() {
    api
      .get<{ worksheets: Summary[] }>('/admin/sent-worksheets')
      .then((d) => {
        setList(d.worksheets);
        setError(null);
      })
      .catch(() => setError(t('admin.sentLoadError')));
  }
  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps

  const fail = (err: unknown) => setError(err instanceof ApiError ? translateApiError(lang, err.message) : t('admin.sentLoadError'));

  async function open(id: number) {
    setError(null);
    setSaved(false);
    setDraft(null);
    setOpenId(id);
    try {
      const d = await api.get<{ questions: EditQuestion[] }>(`/admin/sent-worksheets/${id}`);
      setDraft(d.questions);
    } catch (err) {
      setOpenId(null);
      fail(err);
    }
  }

  async function save() {
    if (openId === null || !draft) return;
    setBusy(true);
    setError(null);
    try {
      const d = await api.put<{ questions: EditQuestion[] }>(`/admin/sent-worksheets/${openId}/questions`, { questions: draft });
      setDraft(d.questions);
      setSaved(true);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  async function remove(w: Summary) {
    if (!(await confirm({ message: t('admin.sentDeleteConfirm'), danger: true }))) return;
    setBusy(true);
    setError(null);
    try {
      await api.delete(`/admin/sent-worksheets/${w.id}`);
      if (openId === w.id) {
        setOpenId(null);
        setDraft(null);
      }
      setList((prev) => (prev ? prev.filter((x) => x.id !== w.id) : prev));
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  const when = (iso: string) => {
    const d = new Date(iso.replace(' ', 'T') + 'Z');
    return Number.isNaN(d.getTime()) ? iso : d.toLocaleString(lang === 'ar' ? 'ar' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' });
  };

  return (
    <div className="stack">
      {error && <div className="form-error-banner" role="alert">{error}</div>}
      {!list && !error && (
        <div className="empty-state">
          <div className="spinner" />
        </div>
      )}
      {list && list.length === 0 && <p className="muted">{t('admin.sentNone')}</p>}

      {list?.map((w) => {
        const isOpen = openId === w.id;
        return (
          <article key={w.id} className="card stack" style={{ gap: 10 }}>
            <div className="flex gap-sm" style={{ flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div style={{ minWidth: 0 }}>
                <strong>
                  {pickText(lang, w.subject.name, w.subject.nameAr)} · {t(`worksheets.${w.difficulty}`)}
                </strong>{' '}
                <span className="badge">{t('admin.sentQuestions', { n: String(w.total) })}</span>
                <p className="muted" style={{ margin: 0, fontSize: 13 }}>
                  {t('admin.sentBy', { name: w.teacher.name })} · <bdi dir="ltr">@{w.teacher.username}</bdi> · {when(w.createdAt)}
                </p>
                {w.video && <p className="muted" style={{ margin: 0, fontSize: 13 }}>{t('admin.sentVideo', { title: pickText(lang, w.video.title, w.video.titleAr) })}</p>}
                {w.topic && <p className="muted" style={{ margin: 0, fontSize: 13 }}>{t('admin.sentTopic', { topic: w.topic })}</p>}
                <p className="muted" style={{ margin: 0, fontSize: 13 }}>{t('admin.sentStarted', { started: String(w.startedCount), solved: String(w.solvedCount) })}</p>
              </div>
              <div className="flex gap-sm" style={{ flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => (isOpen ? (setOpenId(null), setDraft(null)) : void open(w.id))}>
                  {isOpen ? t('admin.sentClose') : t('admin.sentCheck')}
                </button>
                <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void remove(w)}>
                  {t('admin.sentDelete')}
                </button>
              </div>
            </div>

            {isOpen && !draft && (
              <div className="empty-state">
                <div className="spinner" />
              </div>
            )}
            {isOpen && draft && (
              <div className="stack" style={{ gap: 12 }}>
                <WorksheetEditor draft={draft} onChange={(next) => { setDraft(next); setSaved(false); }} />
                <div className="flex gap-sm" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
                  <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void save()}>
                    {t('admin.sentSave')}
                  </button>
                  {saved && <span role="status" style={{ fontWeight: 700, color: 'var(--success, #2e7d4f)' }}>✓ {t('admin.sentSaved')}</span>}
                </div>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
