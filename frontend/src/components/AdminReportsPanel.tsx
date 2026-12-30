import { useEffect, useState } from 'react';
import { Ico } from './Ico';
import { RiFileExcel2Line } from '@remixicon/react';
import { api } from '../lib/api';
import { useLanguage } from '../lib/language-context';
import { formatWatchTime } from '../lib/format';
import { Pagination } from './Pagination';
import { GradeFilterSelect, type GradeFilter } from './GradeFilterSelect';
import { MonthlyTotalChart, StudentWatchHeatmap, type MonthlyWatchTime } from './WatchTimeCharts';
import { BarChart, DonutChart, HBarList } from './Charts';

type RoleFilter = 'all' | 'student' | 'teacher';

// Students AND teachers: watch time and worksheets for both, plus for teachers the videos they posted, the likes from others on them and
// the worksheets they sent that students solved (see backend lib/reportData.ts).
type WatchTimeUser = {
  userId: number;
  username: string;
  displayName: string;
  role: 'student' | 'teacher';
  grade: number | null;
  teacherSubject: string | null;
  schoolName?: string | null;
  watchedSeconds: number;
  reelsWatched: number;
  watchPoints: number;
  worksheetsDone: number;
  likesReceived: number;
  worksheetsSolved: number;
  videosUploaded: number;
  points: number;
  daysSinceJoined: number;
};

type ReportTotals = {
  students: number;
  teachers: number;
  watchedSeconds: number;
  worksheetsDone: number;
  likesReceived: number;
  worksheetsSolved: number;
  videosUploaded: number;
};

type AnalyticsSummary = {
  topPaths: { path: string; views: number }[];
  daily: { day: string; views: number }[];
  totalViews: number;
  quizzesSolved: number;
  xpByActivity: { activity: string; xp: number }[];
  worksheetsByDifficulty: { difficulty: string; submitted: number }[];
};

// A palette slot belongs to its activity, so a quiet month never repaints the survivors.
export const ACTIVITIES: Record<string, { labelKey: string; color: string }> = {
  reel_watch: { labelKey: 'admin.analyticsActivityReelWatch', color: 'var(--viz-1)' },
  reel_quiz: { labelKey: 'admin.analyticsActivityReelQuiz', color: 'var(--viz-2)' },
  boss_defeat: { labelKey: 'admin.analyticsActivityBoss', color: 'var(--viz-3)' },
  craft_puzzle: { labelKey: 'admin.analyticsActivityCraft', color: 'var(--viz-4)' },
  worksheet: { labelKey: 'admin.analyticsActivityWorksheet', color: 'var(--viz-5)' },
  other: { labelKey: 'admin.analyticsActivityOther', color: 'var(--viz-other)' },
};
const DIFFICULTIES = ['easy', 'medium', 'hard'] as const;

/** The last `count` UTC calendar days ending today, oldest first ('YYYY-MM-DD') -- the days the
 * backend's page_views window covers, so quiet days show as empty columns instead of vanishing. */
function lastDays(count: number) {
  return Array.from({ length: count }, (_, i) => new Date(Date.now() - (count - 1 - i) * 86_400_000).toISOString().slice(0, 10));
}

export function dayLabel(day: string, lang: 'en' | 'ar') {
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-QA' : 'en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`));
}

function reportQuery(role: RoleFilter, grade: GradeFilter, extra: Record<string, string> = {}) {
  const params = new URLSearchParams();
  if (role !== 'all') params.set('role', role);
  if (grade !== 'all') params.set('grade', grade);
  for (const [k, v] of Object.entries(extra)) params.set(k, v);
  return params.toString();
}

function TotalsStrip({ totals, role }: { totals: ReportTotals; role: 'student' | 'teacher' }) {
  const { t } = useLanguage();
  const items: [string, string | number][] =
    role === 'teacher'
      ? [
          [t('admin.reportTotalTeachers'), totals.teachers],
          [t('admin.reportTotalWatch'), formatWatchTime(totals.watchedSeconds)],
          [t('admin.reportTotalWsDone'), totals.worksheetsDone],
          [t('admin.reportTotalLikes'), totals.likesReceived],
          [t('admin.reportTotalWsSolved'), totals.worksheetsSolved],
          [t('admin.reportTotalVideos'), totals.videosUploaded],
        ]
      : [
          [t('admin.reportTotalStudents'), totals.students],
          [t('admin.reportTotalWatch'), formatWatchTime(totals.watchedSeconds)],
          [t('admin.reportTotalWsDone'), totals.worksheetsDone],
        ];
  return (
    <div className="grid-cards" style={{ marginBottom: 16 }}>
      {items.map(([label, value]) => (
        <div key={label} className="stat-card stat-card-blue">
          <div className="stat-card-label">{label}</div>
          <div className="stat-card-value" style={{ fontSize: 22 }}>{value}</div>
        </div>
      ))}
    </div>
  );
}

function WatchTimeTable({ roleFilter, gradeFilter }: { roleFilter: 'student' | 'teacher'; gradeFilter: GradeFilter }) {
  const { t } = useLanguage();
  const [users, setUsers] = useState<WatchTimeUser[] | null>(null);
  const [totals, setTotals] = useState<ReportTotals | null>(null);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  // the search box above the table (a name, a username or a school); it asks the server, because the table is paged
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  useEffect(() => {
    const id = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(id);
  }, [search]);

  // A filter change invalidates the current page number, same as AdminUsersPanel.
  useEffect(() => setPage(1), [roleFilter, gradeFilter, query]);

  useEffect(() => {
    api
      .get<{ users: WatchTimeUser[]; totals: ReportTotals; totalPages: number }>(
        `/admin/reports/watch-time?${reportQuery(roleFilter, gradeFilter, { page: String(page), ...(query ? { search: query } : {}) })}`
      )
      .then((data) => {
        setUsers(data.users);
        setTotals(data.totals);
        setTotalPages(data.totalPages);
      })
      .catch(() => setUsers([]));
  }, [roleFilter, gradeFilter, page, query]);

  const isTeacher = roleFilter === 'teacher';
  const th = { padding: '6px 8px' } as const;
  const td = { padding: '6px 8px' } as const;

  return (
    <div className="card">
      <h3 style={{ fontSize: 16, marginBottom: 4 }}>{isTeacher ? t('admin.watchTimeTeachersSection') : t('admin.watchTimeStudentsSection')}</h3>
      <p className="muted" style={{ fontSize: 13, marginTop: 0, marginBottom: 12 }}>
        {isTeacher ? t('admin.watchTimeTeachersSectionSub') : t('admin.watchTimeStudentsSectionSub')}
      </p>

      {totals && users && (users.length > 0 || query) && <TotalsStrip totals={totals} role={roleFilter} />}

      <div className="field" style={{ width: '100%' }}>
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('admin.usageSearchPlaceholder')} aria-label={t('admin.usageSearchPlaceholder')} />
      </div>

      {!users && (
        <div className="empty-state">
          <div className="spinner" />
        </div>
      )}
      {users && users.length === 0 && <p className="muted">{t(query ? 'admin.usageSearchNone' : 'admin.watchTimeEmpty')}</p>}

      {users && users.length > 0 && (
        // scrolls sideways on a phone: focusable and named, so it can be scrolled from the keyboard
        <div style={{ overflowX: 'auto' }} tabIndex={0} role="region" aria-label={isTeacher ? t('admin.watchTimeTeachersSection') : t('admin.watchTimeStudentsSection')}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5 }}>
            <thead>
              <tr style={{ textAlign: 'start' }}>
                <th style={th}>{t('admin.watchTimeColStudent')}</th>
                <th style={th}>{isTeacher ? t('admin.watchTimeColSubject') : t('admin.watchTimeColGrade')}</th>
                <th style={th}>{t('admin.watchTimeColTime')}</th>
                <th style={th}>{t('admin.watchTimeColAvgDay')}</th>
                <th style={th}>{t('admin.watchTimeColAvgMonth')}</th>
                <th style={th}>{t('admin.watchTimeColReels')}</th>
                <th style={th}>{t('admin.watchTimeColWsDone')}</th>
                {isTeacher && <th style={th}>{t('admin.watchTimeColLikes')}</th>}
                {isTeacher && <th style={th}>{t('admin.watchTimeColWsSolved')}</th>}
                {isTeacher && <th style={th}>{t('admin.watchTimeColVideos')}</th>}
                <th style={th}>{t('admin.watchTimeColPoints')}</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.userId} style={{ borderTop: '1px solid rgba(0,0,0,0.08)' }}>
                  <td style={td}>
                    {u.displayName} <span className="muted"><bdi dir="ltr">@{u.username}</bdi></span>
                    {u.schoolName && (
                      <div className="muted" style={{ fontSize: 12 }}>
                        <Ico name="school" size={14} /> {u.schoolName}
                      </div>
                    )}
                  </td>
                  <td style={td}>
                    {u.role === 'teacher'
                      ? u.teacherSubject
                        ? t(`auth.subject_${u.teacherSubject}` as 'auth.subject_math')
                        : '—'
                      : u.grade ?? '—'}
                  </td>
                  <td style={td}>{formatWatchTime(u.watchedSeconds)}</td>
                  <td style={td}>{formatWatchTime(u.watchedSeconds / u.daysSinceJoined)}</td>
                  <td style={td}>{formatWatchTime(u.watchedSeconds / Math.max(1, u.daysSinceJoined / 30.4375))}</td>
                  <td style={td}>{u.reelsWatched}</td>
                  <td style={td}>{u.worksheetsDone}</td>
                  {isTeacher && <td style={td}>{u.likesReceived}</td>}
                  {isTeacher && <td style={td}>{u.worksheetsSolved}</td>}
                  {isTeacher && <td style={td}>{u.videosUploaded}</td>}
                  <td style={td}>{u.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination page={page} totalPages={totalPages} onChange={setPage} />
    </div>
  );
}

function AnalyticsSummaryCard() {
  const { t, lang } = useLanguage();
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);

  useEffect(() => {
    api.get<AnalyticsSummary>('/admin/analytics/summary').then(setSummary).catch(() => setSummary(null));
  }, []);

  if (!summary) return null;

  const days = lastDays(30);
  const viewsByDay = new Map(summary.daily.map((d) => [d.day, d.views]));
  const xpSlices = summary.xpByActivity.map(({ activity, xp }) => {
    const def = ACTIVITIES[activity] ?? ACTIVITIES.other;
    return { key: activity, label: t(def.labelKey), value: xp, color: def.color };
  });
  const submitted = new Map(summary.worksheetsByDifficulty.map((w) => [w.difficulty, w.submitted]));
  const difficultySlices = DIFFICULTIES.map((d, i) => ({ key: d, label: t(`worksheets.${d}`), value: submitted.get(d) ?? 0, color: `var(--viz-ord-${i + 1})` })).filter((s) => s.value > 0);

  return (
    <>
      <div className="card">
        <h2 style={{ fontSize: 16, marginBottom: 12 }}>{t('admin.analyticsTitle')}</h2>
        <div className="grid-cards" style={{ marginBottom: 16 }}>
          <div className="stat-card stat-card-blue">
            <div className="stat-card-label">{t('admin.analyticsTotalViewsLabel')}</div>
            <div className="stat-card-value">{summary.totalViews}</div>
          </div>
          <div className="stat-card stat-card-green">
            <div className="stat-card-label">{t('admin.analyticsQuizzesSolvedLabel')}</div>
            <div className="stat-card-value">{summary.quizzesSolved}</div>
          </div>
        </div>
        <p className="muted" style={{ fontSize: 13, marginBottom: 6 }}>{t('admin.analyticsDailyTitle')}</p>
        <BarChart
          labels={days.map((d) => dayLabel(d, lang))}
          values={days.map((d) => viewsByDay.get(d) ?? 0)}
          format={(n) => String(Math.round(n))}
          ariaLabel={t('admin.analyticsDailyTitle')}
          integer
        />
      </div>

      {summary.topPaths.length > 0 && (
        <div className="card">
          <h3 style={{ fontSize: 16, marginBottom: 12 }}>{t('admin.analyticsTopPages')}</h3>
          <HBarList rows={summary.topPaths.slice(0, 10).map((p) => ({ key: p.path, label: <bdi dir="ltr">{p.path}</bdi>, value: p.views }))} />
        </div>
      )}

      <div className="card" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 28 }}>
        <div>
          <h3 style={{ fontSize: 16, marginBottom: 4 }}>{t('admin.analyticsActivityTitle')}</h3>
          <p className="muted" style={{ fontSize: 13, marginTop: 0, marginBottom: 16 }}>{t('admin.analyticsActivitySubtitle')}</p>
          {xpSlices.length > 0 ? <DonutChart slices={xpSlices} unit={t('common.xpUnit')} ariaLabel={t('admin.analyticsActivityTitle')} /> : <p className="muted">{t('admin.analyticsChartEmpty')}</p>}
        </div>
        <div>
          <h3 style={{ fontSize: 16, marginBottom: 4 }}>{t('admin.analyticsWorksheetsTitle')}</h3>
          <p className="muted" style={{ fontSize: 13, marginTop: 0, marginBottom: 16 }}>{t('admin.analyticsWorksheetsSubtitle')}</p>
          {difficultySlices.length > 0 ? <DonutChart slices={difficultySlices} unit={t('admin.analyticsWorksheetsUnit')} ariaLabel={t('admin.analyticsWorksheetsTitle')} /> : <p className="muted">{t('admin.analyticsChartEmpty')}</p>}
        </div>
      </div>
    </>
  );
}

function MonthlyWatchSection({ roleFilter, gradeFilter }: { roleFilter: 'student' | 'teacher'; gradeFilter: GradeFilter }) {
  const { t } = useLanguage();
  const [data, setData] = useState<MonthlyWatchTime | null>(null);

  useEffect(() => {
    api
      .get<MonthlyWatchTime>(`/admin/reports/watch-time/monthly?${reportQuery(roleFilter, gradeFilter)}`)
      .then(setData)
      .catch(() => setData(null));
  }, [roleFilter, gradeFilter]);

  if (!data) {
    return (
      <div className="card">
        <div className="empty-state">
          <div className="spinner" />
        </div>
      </div>
    );
  }

  const hasTotals = data.totalsBySecond.some((s) => s > 0);

  return (
    <>
      <div className="card">
        <h3 style={{ fontSize: 16, marginBottom: 4 }}>{t('admin.watchTimeMonthlyTitle')}</h3>
        <p className="muted" style={{ fontSize: 13, marginTop: 0, marginBottom: 16 }}>{t('admin.watchTimeMonthlySubtitle')}</p>
        {hasTotals ? <MonthlyTotalChart months={data.months} totalsBySecond={data.totalsBySecond} /> : <p className="muted">{t('admin.watchTimeMonthlyEmpty')}</p>}
      </div>

      <div className="card">
        <h3 style={{ fontSize: 16, marginBottom: 4 }}>{t('admin.watchTimeStudentsTitle')}</h3>
        <p className="muted" style={{ fontSize: 13, marginTop: 0, marginBottom: 16 }}>
          {data.studentCount > data.students.length
            ? t('admin.watchTimeStudentsCap', { n: String(data.students.length), total: String(data.studentCount) })
            : t('admin.watchTimeStudentsSubtitle')}
        </p>
        {data.students.length > 0 ? <StudentWatchHeatmap months={data.months} students={data.students} /> : <p className="muted">{t('admin.watchTimeMonthlyEmpty')}</p>}
      </div>
    </>
  );
}

/** Downloads the locked, branded Excel report for the current filters. A plain fetch (not the JSON api
 * helper) because the response is a file. */
export function ExportButton({ gradeFilter }: { gradeFilter: GradeFilter }) {
  const { t, lang } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function download() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/reports/export.xlsx?${reportQuery('all', gradeFilter, { lang })}`, {
        credentials: 'include',
        headers: { 'X-Requested-With': 'anees' },
      });
      if (!res.ok) throw new Error(String(res.status));
      const filename = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? 'Anees-Report.xlsx';
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError(t('admin.exportError'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack" style={{ gap: 4, alignItems: 'flex-end' }}>
      <button type="button" className="btn btn-primary" onClick={download} disabled={busy}>
        <RiFileExcel2Line size={17} style={{ verticalAlign: -3, marginInlineEnd: 6 }} />
        {busy ? t('admin.exporting') : t('admin.exportExcel')}
      </button>
      {error && <small style={{ color: 'var(--danger, #c0392b)' }} role="alert">{error}</small>}
    </div>
  );
}

export function AdminReportsPanel({ gradeFilter, onGradeChange }: { gradeFilter: GradeFilter; onGradeChange: (g: GradeFilter) => void }) {
  // The grade filter scopes the student sections and the Excel export's student data; teachers have no
  // grade, so their sections always show everyone. It lives in AdminPage because the export button sits
  // in the page header.
  const { t } = useLanguage();

  return (
    <div className="stack">
      <AnalyticsSummaryCard />
      <div className="card">
        <div className="stack" style={{ gap: 4 }}>
          <div className="field" style={{ maxWidth: 220, marginBottom: 0 }}>
            <GradeFilterSelect value={gradeFilter} onChange={onGradeChange} />
          </div>
          <small className="muted">{t('admin.reportGradeNote')}</small>
        </div>
      </div>

      <h2 style={{ fontSize: 20, margin: '8px 0 0' }}>{t('admin.reportTotalStudents')}</h2>
      <MonthlyWatchSection roleFilter="student" gradeFilter={gradeFilter} />
      <WatchTimeTable roleFilter="student" gradeFilter={gradeFilter} />

      <h2 style={{ fontSize: 20, margin: '16px 0 0' }}>{t('admin.reportTotalTeachers')}</h2>
      <MonthlyWatchSection roleFilter="teacher" gradeFilter="all" />
      <WatchTimeTable roleFilter="teacher" gradeFilter="all" />
    </div>
  );
}
