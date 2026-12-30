import { useEffect, useMemo, useRef } from 'react';
import { useLanguage } from '../lib/language-context';
import { groupMathVideos, type CurriculumUnit } from '../lib/mathCurriculum';
import type { ReelSlideData } from './ReelSlide';

// The Maths playlist on the Reels page, for grade 5 (ReelsPage): First term, then the second term's units in book order
// (lib/mathCurriculum.ts), then other grades' maths videos (teachers and admins only). A unit lists its lessons with a play row
// per video, or a note that the lesson's video is coming; tapping a video hands that unit's (or that list's) videos to the reel
// player, starting at the one tapped. Which view is open is kept by ReelsPage, so "Back" from the player returns here.

export type MathView = { kind: 'units' } | { kind: 'unit'; number: number } | { kind: 'list'; which: 'firstTerm' | 'otherGrades' };
export type PlayItem = { reelId: number; label?: string };

type Props = {
  videos: ReelSlideData[];
  view: MathView;
  onView: (view: MathView) => void;
  onPlay: (items: PlayItem[], startIndex: number) => void;
};

const pick = (lang: string, ar: string, en: string) => (lang === 'ar' ? ar : en);

export function MathPlaylistBrowser({ videos, view, onView, onPlay }: Props) {
  const { t, lang, dir } = useLanguage();
  const groups = useMemo(() => groupMathVideos(videos), [videos]);
  const heading = useRef<HTMLHeadingElement>(null);
  const viewKey = JSON.stringify(view);
  // a new view starts at the top, and a screen reader hears its title
  useEffect(() => {
    heading.current?.closest('.math-browser')?.scrollTo({ top: 0 });
    if (view.kind !== 'units') heading.current?.focus({ preventScroll: true });
  }, [viewKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const unitName = (u: CurriculumUnit) => pick(lang, u.titleAr, u.titleEn);
  const back = (to: MathView, name: string) => (
    <button type="button" className="math-back" onClick={() => onView(to)}>
      <span aria-hidden="true">{dir === 'rtl' ? '›' : '‹'}</span> {t('reels.backTo', { name })}
    </button>
  );
  const count = (n: number) => (n > 0 ? t('reels.videoCount', { count: String(n) }) : t('reels.videosComingSoon'));

  if (view.kind === 'unit') {
    const group = groups.units.find((g) => g.unit.number === view.number);
    if (!group) return null;
    const unitLabel = t('reels.unitLabel', { number: String(group.unit.number) });
    // the whole unit plays in lesson order, so swiping moves on to the next lesson's video
    const items: PlayItem[] = group.lessons.flatMap(({ lesson, videos: vs }) =>
      vs.map((v) => ({ reelId: v.reelId, label: `${unitLabel} · ${lesson.code} ${pick(lang, lesson.titleAr, lesson.titleEn)}` }))
    );
    let index = 0;
    return (
      <div className="math-browser">
        {back({ kind: 'units' }, t('reels.allUnits'))}
        <p className="math-kicker">{unitLabel}</p>
        <h2 ref={heading} tabIndex={-1} className="math-title">
          {unitName(group.unit)}
        </h2>
        <p className="math-progress-text">{t('reels.lessonsReady', { ready: String(group.ready), total: String(group.lessons.length) })}</p>
        <ol className="math-lessons">
          {group.lessons.map(({ lesson, videos: vs }) => (
            <li key={lesson.code} className={`math-lesson${vs.length ? '' : ' is-waiting'}`}>
              <div className="math-lesson-head">
                <span className="math-code" dir="ltr">{lesson.code}</span>
                <span>{pick(lang, lesson.titleAr, lesson.titleEn)}</span>
              </div>
              {vs.length ? (
                vs.map((v) => {
                  const at = index++;
                  return (
                    <button key={v.reelId} type="button" className="math-play" onClick={() => onPlay(items, at)}>
                      <span className="math-play-icon" aria-hidden="true">▶</span>
                      <span>{v.title}</span>
                    </button>
                  );
                })
              ) : (
                <p className="math-soon">{t('reels.lessonComingSoon')}</p>
              )}
            </li>
          ))}
        </ol>
      </div>
    );
  }

  if (view.kind === 'list') {
    const list = view.which === 'firstTerm' ? groups.firstTerm : groups.otherGrades;
    const items: PlayItem[] = list.map((v) => ({ reelId: v.reelId }));
    return (
      <div className="math-browser">
        {back({ kind: 'units' }, t('reels.allUnits'))}
        <h2 ref={heading} tabIndex={-1} className="math-title">
          {t(view.which === 'firstTerm' ? 'reels.firstTerm' : 'reels.otherGrades')}
        </h2>
        {list.length ? (
          <ol className="math-lessons">
            {list.map((v, i) => (
              <li key={v.reelId} className="math-lesson">
                <button type="button" className="math-play" onClick={() => onPlay(items, i)}>
                  <span className="math-play-icon" aria-hidden="true">▶</span>
                  <span>
                    {v.title}
                    {view.which === 'otherGrades' && v.grade != null && (
                      <span className="math-sub"> · {t('teacherReels.gradeOption', { number: String(v.grade) })}</span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <p className="math-soon">{t('reels.videosComingSoon')}</p>
        )}
      </div>
    );
  }

  return (
    <div className="math-browser">
      <h2 ref={heading} tabIndex={-1} className="math-title">
        {t('reels.playlistMath')} · {t('teacherReels.gradeOption', { number: '5' })}
      </h2>
      <h3 className="math-term">{t('reels.firstTerm')}</h3>
      <button type="button" className="math-card" onClick={() => onView({ kind: 'list', which: 'firstTerm' })}>
        <span className="math-card-title">{t('reels.allVideos')}</span>
        <span className="math-card-meta">{count(groups.firstTerm.length)}</span>
      </button>
      <h3 className="math-term">{t('reels.secondTerm')}</h3>
      <ul className="math-units">
        {groups.units.map((g) => (
          <li key={g.unit.number}>
            <button type="button" className="math-card" onClick={() => onView({ kind: 'unit', number: g.unit.number })}>
              <span className="math-kicker">{t('reels.unitLabel', { number: String(g.unit.number) })}</span>
              <span className="math-card-title">{unitName(g.unit)}</span>
              <span className="math-card-meta">{t('reels.lessonsReady', { ready: String(g.ready), total: String(g.lessons.length) })}</span>
              <span className="math-bar" aria-hidden="true">
                <span style={{ inlineSize: `${(g.ready / g.lessons.length) * 100}%` }} />
              </span>
            </button>
          </li>
        ))}
      </ul>
      {groups.otherGrades.length > 0 && (
        <>
          <h3 className="math-term">{t('reels.otherGrades')}</h3>
          <button type="button" className="math-card" onClick={() => onView({ kind: 'list', which: 'otherGrades' })}>
            <span className="math-card-title">{t('reels.allVideos')}</span>
            <span className="math-card-meta">{count(groups.otherGrades.length)}</span>
          </button>
        </>
      )}
    </div>
  );
}
