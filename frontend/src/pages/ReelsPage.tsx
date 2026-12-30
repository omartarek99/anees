import { Skeleton } from '../components/Skeleton';
import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Swiper, SwiperSlide } from 'swiper/react';
import type { Swiper as SwiperClass } from 'swiper';
import 'swiper/css';
import { setReelsMuted as setMuted, useReelsMuted } from '../lib/reelSound';

// One wheel or trackpad gesture moves exactly one reel. Swiper's Mousewheel module started a new slide whenever the wheel delta
// rose again, and a trackpad's momentum (or a smooth-scrolling mouse) keeps sending rising deltas for a second or more, so one
// flick skipped two or three reels. Here a gesture is a run of wheel events with gaps under WHEEL_QUIET ms: its first real
// movement turns one reel and the rest of the run is swallowed. The quiz and results sheets (swiper-no-mousewheel) scroll themselves.
const WHEEL_QUIET = 140;
// A trackpad's momentum tail keeps the run going for a second, so a second deliberate flick right after the first used to be swallowed until the
// tail died out (it felt stuck). A momentum tail only ever fades, so a clear jump in strength once the last turn has finished and a moment has
// passed is a new flick: it turns the next reel at once.
const NEW_FLICK_AFTER = 450; // ms since the last turn
const NEW_FLICK_RISE = 2.2; // times stronger than the event before it
const NEW_FLICK_MIN = 24; // and at least this strong (px)
function oneReelPerWheelGesture(el: HTMLElement, getSwiper: () => SwiperClass | null) {
  let last = -Infinity;
  let lastTurn = -Infinity;
  let lastAbs = 0;
  let used = false;
  const onWheel = (e: WheelEvent) => {
    const swiper = getSwiper();
    if (!swiper || (e.target as Element).closest?.('.swiper-no-mousewheel') || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    e.preventDefault();
    const abs = Math.abs(e.deltaY) * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
    if (e.timeStamp - last > WHEEL_QUIET) used = false;
    else if (used && !swiper.animating && e.timeStamp - lastTurn > NEW_FLICK_AFTER && abs >= NEW_FLICK_MIN && abs > lastAbs * NEW_FLICK_RISE) used = false;
    last = e.timeStamp;
    lastAbs = abs;
    if (used || swiper.animating || !e.deltaY || (e.deltaMode === 0 && Math.abs(e.deltaY) < 4)) return;
    used = true;
    lastTurn = e.timeStamp;
    if (e.deltaY > 0) swiper.slideNext();
    else swiper.slidePrev();
  };
  el.addEventListener('wheel', onWheel, { passive: false });
  return () => el.removeEventListener('wheel', onWheel);
}
import { api } from '../lib/api';
import { useAuth } from '../lib/auth-context';
import { useLanguage } from '../lib/language-context';
import { pickText } from '../lib/i18n';
import { ReelSlide, type ReelSlideData, type ReelSlideControls } from '../components/ReelSlide';
import { ReelActionRail } from '../components/ReelActionRail';
import { PointsInfoModal } from '../components/PointsInfoModal';
import { MathPlaylistBrowser, type MathView, type PlayItem } from '../components/MathPlaylistBrowser';

// One flattened entry per reel, exactly as GET /reels/feed returns it — a level can have
// several reels (the seeded lesson plus any teacher ones), and grade-based teacher reels
// (no map level at all) arrive with a synthetic negative `level.levelNumber` (see
// backend/src/routes/reels.ts) so they can never collide with a real level's entries.
type FlatReelEntry = {
  comingSoon: boolean;
  level: { levelNumber: number; title: string; titleAr?: string | null; kind: string };
  subject: { key: string; name: string; nameAr?: string | null; icon: string };
  grade: number | null;
  /** where the video sits in the books (backend lib/questionBank.ts curriculumPlace): its unit (skill area), lesson and book order; null when unknown */
  place: { unit: string; lesson: string; order: number; term: number; code: string | null } | null;
  reel: {
    id: number;
    title: string;
    titleAr?: string | null;
    scriptText: string;
    scriptTextAr?: string | null;
    videoUrl: string | null;
    author: { username: string; displayName: string; avatarKey: string; avatarUrl: string | null; rankKey?: string } | null;
    questions: { id: number; text: string; textAr?: string | null; choices: string[]; choicesAr?: string[] | null; order: number; format?: 'choice' | 'match' }[];
    matchPool?: string[];
    matchPoolAr?: string[];
    // every like on the lesson (its teacher's own included), and whether this viewer is one of them
    likeCount: number;
    likedByMe: boolean;
  };
  progress: { status: 'locked' | 'available' | 'completed'; stars: number };
};

/** The slide in view and its neighbours (round the loop) are the only ones that get a <video>. */
function isNearActive(i: number, active: number, total: number): boolean {
  const d = Math.abs(i - active);
  return Math.min(d, total - d) <= 1;
}

type Like = { likeCount: number; likedByMe: boolean };

// The Playlists tab: one playlist per subject, in this order (subject keys from backend/src/lib/ensureSubjects.ts).
const PLAYLISTS = [
  { key: 'math', label: 'reels.playlistMath' },
  { key: 'science', label: 'reels.playlistScience' },
  { key: 'english', label: 'reels.playlistEnglish' },
  { key: 'arabic', label: 'reels.playlistArabic' },
] as const;
type Tab = 'forYou' | (typeof PLAYLISTS)[number]['key'];

export function ReelsPage() {
  const { user, refreshUser } = useAuth();
  // Only a student earns XP (and so has the points explainer); a teacher's empty feed points to their own lessons, not the map.
  const isStudent = user?.role === 'student';
  const { t, lang, dir } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const [rawDetails, setRawDetails] = useState<FlatReelEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // null until Swiper reports a real slide-change event — see `initialIndex` fallback below.
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const swiperRef = useRef<SwiperClass | null>(null);
  const wheelOff = useRef<(() => void) | null>(null);
  const wheelFrame = useCallback((el: HTMLDivElement | null) => {
    wheelOff.current?.();
    wheelOff.current = el ? oneReelPerWheelGesture(el, () => swiperRef.current) : null;
  }, []);

  // Likes are kept on the feed entries themselves (the action rail that shows them renders once, outside the Swiper frame). A tap flips the
  // heart at once, the server's answer then sets the real count, and a failed request puts the heart back. One request per lesson at a time,
  // so a quick double tap can't have its answers land out of order.
  const likeInFlight = useRef(new Set<number>());
  const setLike = useCallback(
    (reelId: number, like: Like) => setRawDetails((prev) => prev.map((d) => (d.reel.id === reelId ? { ...d, reel: { ...d.reel, ...like } } : d))),
    []
  );
  const toggleLike = useCallback(
    async (reelId: number, was: Like) => {
      if (likeInFlight.current.has(reelId)) return;
      likeInFlight.current.add(reelId);
      const liked = !was.likedByMe;
      setLike(reelId, { likedByMe: liked, likeCount: Math.max(0, was.likeCount + (liked ? 1 : -1)) });
      try {
        const res = await api.post<Like>(`/reels/${reelId}/like`, { liked });
        setLike(reelId, { likeCount: res.likeCount, likedByMe: res.likedByMe });
      } catch {
        setLike(reelId, was);
      } finally {
        likeInFlight.current.delete(reelId);
      }
    },
    [setLike]
  );

  // Sound preference persists across swipes (TikTok-style) rather than resetting per slide.
  // Starts with the sound ON. A browser only lets a video start with sound after the person has touched the page (so on a fresh load of
  // /reels -- a reload, a bookmark -- it refuses): ReelSlide then reports it (onSoundBlocked), the video plays muted instead, and the first tap
  // anywhere on the page switches the sound on. Coming from another page of the app (a click already happened) it just plays with sound.
  const muted = useReelsMuted(); // shared with the welcome window's sound button (GuideHost)
  const [soundBlocked, setSoundBlocked] = useState(false);
  const toggleMute = useCallback(() => {
    setSoundBlocked(false);
    setMuted((m) => !m);
  }, []);
  const handleSoundBlocked = useCallback(() => {
    setMuted(true);
    setSoundBlocked(true);
  }, []);
  useEffect(() => {
    if (!soundBlocked) return;
    // The sound comes on at the first touch of any kind. iPhone Safari only counts a touch END (or a click) as the permission to play with sound, not
    // the touch start, and only lets the sound be switched on inside that same event: so the playing video is unmuted right here, synchronously,
    // as well as through React state (which lands a moment later, outside the event).
    let done = false;
    const unmute = (e: Event) => {
      // the speaker button handles its own tap
      // a speaker button (here or on the welcome window) handles its own tap; a tap on the welcome window is not a wish for sound
      if (done || (e.target as Element | null)?.closest?.('[data-sound-toggle], .guide-welcome')) return;
      done = true;
      document.querySelectorAll<HTMLVideoElement>('.swiper-slide-active video').forEach((v) => {
        v.muted = false;
        void v.play().catch(() => {});
      });
      setSoundBlocked(false);
      setMuted(false);
    };
    const events = ['pointerup', 'touchend', 'click', 'keydown'] as const;
    for (const ev of events) window.addEventListener(ev, unmute, { capture: true });
    return () => {
      for (const ev of events) window.removeEventListener(ev, unmute, { capture: true });
    };
  }, [soundBlocked]);

  // The action rail's diamond opens this -- a quick explainer of how points work.
  const [pointsInfoOpen, setPointsInfoOpen] = useState(false);

  // Controls for whichever ReelSlide is currently active — lets the external action rail
  // open that slide's quiz (each slide's own "are you still watching?" check, driven by its
  // own loop count, is otherwise fully self-contained -- see ReelSlide).
  const activeControlsRef = useRef<ReelSlideControls | null>(null);

  const registerActiveControls = useCallback((controls: ReelSlideControls | null) => {
    activeControlsRef.current = controls;
  }, []);

  // Deep-link support (e.g. a Map-page "Watch the lesson" link with ?level=N): captured once
  // on mount, then handed to Swiper as `initialSlide` so it starts on the right slide from
  // its very first render — no post-mount imperative jump needed.
  const [deepLinkLevel] = useState(() => {
    const level = searchParams.get('level');
    return level ? Number(level) : null;
  });

  // Only lessons with a video are in the feed (no placeholder reels), and ones whose file turned out not to exist (deleted from the storage, a
  // broken link) are left out for the rest of the visit, so a student only ever scrolls through reels that play.
  const [brokenIds, setBrokenIds] = useState<number[]>([]);
  const handleVideoFailed = useCallback((reelId: number) => setBrokenIds((b) => (b.includes(reelId) ? b : [...b, reelId])), []);

  // For you: every lesson in a random order (the server's). A playlist: one subject and one grade, in curriculum order (unit, then lesson).
  const [tab, setTab] = useState<Tab>('forYou');
  const [lastPlaylist, setLastPlaylist] = useState<Tab>('math');
  // Maths for grade 5 opens as lists (terms, units, lessons: MathPlaylistBrowser); a tapped video plays its unit's (or list's) videos here.
  const [mathView, setMathView] = useState<MathView>({ kind: 'units' });
  const [playing, setPlaying] = useState<{ id: number; items: PlayItem[] } | null>(null);
  const pickTab = (next: Tab) => {
    if (next === tab) return;
    if (next !== 'forYou') setLastPlaylist(next);
    setTab(next);
    setPlaying(null);
    setActiveIndex(0);
  };
  const playFromList = useCallback((items: PlayItem[], startIndex: number) => {
    setPlaying((p) => ({ id: (p?.id ?? 0) + 1, items }));
    setActiveIndex(startIndex);
  }, []);

  const allSlides: ReelSlideData[] = useMemo(
    () =>
      rawDetails.filter((detail) => !!detail.reel.videoUrl && !brokenIds.includes(detail.reel.id)).map((detail) => ({
        levelNumber: detail.level.levelNumber,
        reelId: detail.reel.id,
        title: pickText(lang, detail.reel.title, detail.reel.titleAr),
        scriptText: pickText(lang, detail.reel.scriptText, detail.reel.scriptTextAr),
        videoUrl: detail.reel.videoUrl,
        subjectIcon: detail.subject.icon,
        subjectKey: detail.subject.key,
        subjectName: pickText(lang, detail.subject.name, detail.subject.nameAr),
        grade: detail.grade,
        place: detail.place,
        author: detail.reel.author,
        questions: [...detail.reel.questions]
          .sort((a, b) => a.order - b.order)
          .map((q) => ({
            id: q.id,
            text: pickText(lang, q.text, q.textAr),
            choices: lang === 'ar' && q.choicesAr?.length ? q.choicesAr : q.choices,
            format: q.format,
          })),
        matchPool: (lang === 'ar' && detail.reel.matchPoolAr?.length ? detail.reel.matchPoolAr : detail.reel.matchPool) ?? [],
        completed: detail.progress.status === 'completed',
        stars: detail.progress.stars,
      })),
    [rawDetails, lang, brokenIds]
  );
  // A playlist is one subject in curriculum order. A student sees only the videos of their own grade (For you shows every grade); a teacher, or an account
  // with no grade, sees every grade, the lowest first.
  const playlistSlides = useMemo(() => {
    if (tab === 'forYou') return allSlides;
    return allSlides
      .filter((s) => s.subjectKey === tab && (!isStudent || !user?.grade || s.grade === user.grade))
      .map((s) => {
        const gradeText = s.grade != null ? t('teacherReels.gradeOption', { number: String(s.grade) }) : '';
        const placeText = s.place ? `${s.place.unit} · ${s.place.lesson}` : '';
        return { ...s, placeLabel: [gradeText, placeText].filter(Boolean).join(' · ') || undefined };
      })
      .sort((a, b) => (a.grade ?? Infinity) - (b.grade ?? Infinity) || (a.place?.order ?? Infinity) - (b.place?.order ?? Infinity) || a.title.localeCompare(b.title));
  }, [allSlides, tab, t, isStudent, user?.grade]);
  // A student of another grade keeps the plain maths playlist; grade 5 students, teachers and admins get the lists.
  const mathBrowse = tab === 'math' && (!isStudent || !user?.grade || user.grade === 5);
  const slides = useMemo(() => {
    if (!mathBrowse) return playlistSlides;
    if (!playing) return [];
    const byId = new Map(playlistSlides.map((s) => [s.reelId, s]));
    return playing.items.flatMap((it) => {
      const s = byId.get(it.reelId);
      return s ? [{ ...s, placeLabel: it.label ?? s.placeLabel }] : [];
    });
  }, [mathBrowse, playing, playlistSlides]);
  // the lists show until a video is picked (and again if every picked video turned out broken)
  const showMathLists = mathBrowse && slides.length === 0;
  const backName =
    mathView.kind === 'unit'
      ? t('reels.unitLabel', { number: String(mathView.number) })
      : mathView.kind === 'list'
        ? t(mathView.which === 'firstTerm' ? 'reels.firstTerm' : 'reels.otherGrades')
        : t('reels.allUnits');

  // Swiper's own `loop` mode gives us the endless-feed behavior for free (it clones slides
  // internally for seamless wraparound) — no need to manually duplicate laps of data.
  const loopEnabled = slides.length > 1;

  const initialIndex = useMemo(() => {
    if (deepLinkLevel === null) return 0;
    const index = slides.findIndex((s) => s.levelNumber === deepLinkLevel);
    return index === -1 ? 0 : index;
  }, [slides, deepLinkLevel]);

  const loadFeed = useCallback(async () => {
    setLoading(true);
    try {
      setRawDetails(await api.get<FlatReelEntry[]>('/reels/feed'));
      setError(null);
    } catch {
      setError(t('reels.loadError'));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  // The deep-link level was captured into state on mount; drop it from the URL right away so
  // it doesn't re-trigger anything on a later re-render.
  useEffect(() => {
    if (deepLinkLevel !== null) setSearchParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function completedNow() {
    try {
      // One request covers both jobs the old code needed two round trips for: fresh
      // progress/stars on reels already in the feed, and any reel the completion just
      // unlocked. Existing entries keep their position (so the Swiper doesn't jump); newly
      // unlocked ones are appended. Keyed by reel id, not level number -- a level can now
      // hold several reels (the seeded lesson plus any teacher ones).
      // Fetched alongside refreshUser (two independent GETs) rather than after it.
      const [, feed] = await Promise.all([refreshUser(), api.get<FlatReelEntry[]>('/reels/feed')]);
      const byReelId = new Map(feed.map((d) => [d.reel.id, d]));
      setRawDetails((prev) => {
        const refreshed = prev.map((d) => byReelId.get(d.reel.id) ?? d);
        const known = new Set(prev.map((d) => d.reel.id));
        const newlyUnlocked = feed.filter((d) => !known.has(d.reel.id));
        return [...refreshed, ...newlyUnlocked];
      });
    } catch {
      // feed will resync on next visit
    }
  }

  // The slides are memoised, so what they are handed must stay the same function between renders.
  const completedRef = useRef(completedNow);
  completedRef.current = completedNow;
  const handleCompleted = useCallback(() => completedRef.current(), []);
  const handleNext = useCallback(() => swiperRef.current?.slideNext(), []);

  if (loading) {
    return (
      <Skeleton kind="reel" />
    );
  }

  if (error) {
    return <div className="form-error-banner">{error}</div>;
  }

  // Nothing to watch yet (lessons come from teachers' uploads): say so and point at what is there, rather than showing a blank frame.
  if (allSlides.length === 0) {
    return (
      <div className="empty-state card stack" style={{ maxWidth: 520, margin: '40px auto' }}>
        <h1 className="sr-only">{t('nav.reels')}</h1>
        <h2>{t('reels.emptyTitle')}</h2>
        <p>{t(isStudent ? 'reels.emptyBody' : 'reels.emptyBodyTeacher')}</p>
        <div className="flex-center gap-md" style={{ flexWrap: 'wrap' }}>
          {isStudent ? (
            <Link to="/map" className="btn btn-primary">
              {t('home.openMap')}
            </Link>
          ) : (
            <Link to="/teacher/reels" className="btn btn-primary">
              {t('nav.myReels')}
            </Link>
          )}
          <Link to="/worksheets" className="btn btn-secondary">
            {t('nav.worksheets')}
          </Link>
        </div>
      </div>
    );
  }

  // the slide in view, kept inside the list when a lesson has just been dropped from it
  const current = Math.min(activeIndex ?? initialIndex, Math.max(0, slides.length - 1));
  const activeSlide = slides[current] as ReelSlideData | undefined;
  const activeReel = activeSlide && rawDetails.find((d) => d.reel.id === activeSlide.reelId)?.reel;

  return (
    // Cancels .app-main's own padding (20px/24px/96px) so this page -- and only this page --
    // gets to use the full viewport height for the frame below, TikTok-style, instead of
    // sitting in a shorter box with a lot of dead space above and below it.
    <div className="reels-bleed">
      {/* The feed has no visible title (the video fills the frame); screen readers still get the page's name. */}
      <h1 className="sr-only">{t('nav.reels')}</h1>
      {/* `direction: ltr` here keeps the action rail on the physical right of the frame in both
          languages (matching TikTok, which never mirrors its action rail for RTL) — the inner
          wrapper resets back to the real page direction so the reel's own caption/badge/exit-
          button logical-property layout still mirrors correctly for Arabic. */}
      <div className="reels-frame-row flex-center gap-md" style={{ direction: 'ltr' }}>
        <div ref={wheelFrame} className="reels-stage" style={{ direction: dir, width: 'min(100%, 560px, calc(100dvh * 0.5625))', height: '100%' /* exactly the shape of a 9:16 video: on a laptop it fills the frame edge to edge, nothing cut and no side bars */ }}>
        {/* For you / Playlists: a bar of buttons above the reel (not over the video), the playlists under it */}
        <div className="reels-switch">
        <div className="reels-tabs" role="tablist">
          {(['forYou', 'playlists'] as const).map((k) => {
            const on = k === 'forYou' ? tab === 'forYou' : tab !== 'forYou';
            return (
              <button key={k} type="button" role="tab" aria-selected={on} className={`reels-tab${on ? ' is-on' : ''}`} onClick={() => pickTab(k === 'forYou' ? 'forYou' : lastPlaylist)}>
                {t(k === 'forYou' ? 'reels.tabForYou' : 'reels.tabPlaylists')}
              </button>
            );
          })}
        </div>
        {tab !== 'forYou' && (
          <div className="reels-playlists">
            {PLAYLISTS.map((p) => (
              <button key={p.key} type="button" aria-pressed={tab === p.key} className={`reels-playlist${tab === p.key ? ' is-on' : ''}`} onClick={() => pickTab(p.key)}>
                {t(p.label)}
              </button>
            ))}
          </div>
        )}
        {mathBrowse && !showMathLists && (
          <button type="button" className="reels-back" onClick={() => setPlaying(null)}>
            <span aria-hidden="true">{dir === 'rtl' ? '›' : '‹'}</span> {t('reels.backTo', { name: backName })}
          </button>
        )}
        </div>
        <div className="reels-screen">
        {showMathLists ? (
          <MathPlaylistBrowser videos={playlistSlides} view={mathView} onView={setMathView} onPlay={playFromList} />
        ) : slides.length === 0 ? (
          <div className="reels-playlist-empty">{t('reels.playlistEmpty')}</div>
        ) : (
        <Swiper
          key={`${tab}-${playing?.id ?? 0}-${slides.length}`}
          direction="vertical"
          speed={380}
          threshold={4}
          longSwipesRatio={0.2}
          loop={loopEnabled}
          initialSlide={current}
          // A reel never has to finish playing before the student can move on — swiping (or
          // scrolling) to the next lesson is always available in watch mode; only the quiz/
          // results overlays opt out via the swiper-no-swiping/-mousewheel classes above.
          onSwiper={(swiper) => {
            swiperRef.current = swiper;
          }}
          onSlideChange={(swiper) => setActiveIndex(swiper.realIndex)}
          style={{
            height: '100%',
            width: '100%',
            background: '#0b0b0f',
            // a soft landing (fast start, long gentle stop) instead of the default ease, which reads as a jerk with a wheel or trackpad
            '--swiper-wrapper-transition-timing-function': 'cubic-bezier(0.22, 1, 0.36, 1)',
          } as React.CSSProperties}
        >
          {slides.map((slide, i) => (
            <SwiperSlide key={slide.reelId}>
              <ReelSlide
                data={slide}
                isActive={i === (current)}
                loadVideo={isNearActive(i, current, slides.length)}
                preloadNext={i === ((current) + 1) % slides.length}
                muted={muted}
                onSoundBlocked={handleSoundBlocked}
                onCompleted={handleCompleted}
                onNext={handleNext}
                onVideoFailed={handleVideoFailed}
                hasNext={loopEnabled}
                registerActiveControls={registerActiveControls}
              />
            </SwiperSlide>
          ))}
        </Swiper>
        )}
        </div>
        </div>

        {/* Action rail lives outside the reel frame (TikTok-desktop style), always reflecting
            whichever slide is currently active. */}
        {activeSlide && activeReel && (
          <ReelActionRail
            author={activeSlide.author}
            liked={activeReel.likedByMe}
            likeCount={activeReel.likeCount}
            onToggleLike={() => toggleLike(activeReel.id, { likeCount: activeReel.likeCount, likedByMe: activeReel.likedByMe })}
            questionCount={activeSlide.questions.length}
            onOpenQuiz={isStudent ? () => activeControlsRef.current?.openQuiz() : undefined}
            onOpenPointsInfo={isStudent ? () => setPointsInfoOpen(true) : undefined}
            muted={muted}
            onToggleMute={toggleMute}
          />
        )}
        {isStudent && <PointsInfoModal open={pointsInfoOpen} onClose={() => setPointsInfoOpen(false)} />}
      </div>
    </div>
  );
}
