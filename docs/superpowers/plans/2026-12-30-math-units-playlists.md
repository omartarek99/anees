# Maths playlists by term, unit and lesson — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reels → Playlists → Maths shows grade 5 maths as First term / Second term (units 7–15 → lessons → videos), with a
"coming soon" note on lessons that have no video, and plays a tapped video in the normal reel player.

**Architecture:** The server's existing matcher (`curriculumPlace`) also returns the matched lesson's term and code ("7-3").
The site holds the unit/lesson list (Arabic + English) in one data file with a pure grouping function; the Reels page shows
a list view for maths and hands the chosen group's videos to the existing Swiper player.

**Tech Stack:** Express + TypeScript backend, React 18 + TypeScript frontend, tsx for check scripts.

**Spec:** `docs/superpowers/specs/2026-12-30-math-units-playlists-design.md`

## Global Constraints

- No database change. No new dependency.
- Units 7–9 titles from `math-5-s2-lessons.xlsx`; units 10–15 from `backend/question-bank/math-5-2.md`. Unit 7's title is the
  bank's ("استعمال الكسور المتكافئة لجمع وطرح الكسور الاعتيادية"); fix the Excel to match.
- Copy: coming soon = "This lesson's video will be uploaded soon" / «سيُرفع مقطع هذا الدرس قريبًا» (the site calls videos «مقاطع»).
- Every new string exists in both `en` and `ar` sections of `i18n.ts` (CRLF file: edit with the normalising Python helper,
  then diff the key set per section against HEAD).
- Students of other grades, other subjects and "For you" behave exactly as today.

## Review Focus

- A grade 5 student with no maths videos at all: units still list with "0 of N lessons ready"; First term says videos are coming soon.
- Two videos matched to one lesson: both listed; "lessons ready" counts lessons, not videos.
- A video whose file fails to load (already dropped by `brokenIds`): it disappears from the lists too, and the counts follow.
- Arabic (RTL): back arrow and list alignment mirror; lesson codes stay "7-3" (left-to-right digits).
- Teacher / admin: sees grade 5 lists plus "Other grades"; their action rail and quiz behave as before while playing.

---

### Task 1: The matcher returns term and lesson code

**Files:**
- Modify: `backend/src/lib/questionBank.ts` (`curriculumPlace`)
- Create: `backend/scripts/curriculum-place-check.ts`

**Interfaces:**
- Produces: `curriculumPlace(subject, grade, text): { unit: string; lesson: string; order: number; term: number; code: string | null } | null`
  where `code` is the lesson number parsed from the bank heading ("الدرس 7-3: ..." → `"7-3"`), `term` is `BankLesson.term`.

- [ ] **Step 1: Write the check** — asserts, via `node:assert`:
  - `curriculumPlace('math', 5, 'جمع الكسور الاعتيادية ذات المقامات المختلفة')` → `term === 2`, `code === '7-3'`
  - `curriculumPlace('math', 5, 'حجم أشباه المكعب')` → `term === 2`, `code === '10-3'`
  - `curriculumPlace('math', 5, 'مقارنة الكسور العشرية')` → `term === 1`, `code === '1-5'`
  - `curriculumPlace('math', 5, 'كرة القدم في قطر')` → `null`
- [ ] **Step 2: Run** `cd backend && npx tsx scripts/curriculum-place-check.ts` — expected: fails (no `term`/`code`).
- [ ] **Step 3: Implement** — add `term` and `code` (`/(\d+-\d+)/.exec(title)?.[1] ?? null`) to the cached place object.
- [ ] **Step 4: Run the check** — expected: `curriculum place check: ok`. Run `npx tsc --noEmit` in backend — no errors.

### Task 2: Unit and lesson list, and the grouping function

**Files:**
- Create: `frontend/src/lib/mathCurriculum.ts`
- Create: `frontend/scripts/math-curriculum-check.ts` (run with backend's tsx)

**Interfaces:**
- Produces:
  - `type CurriculumLesson = { code: string; titleAr: string; titleEn: string }`
  - `type CurriculumUnit = { number: number; titleAr: string; titleEn: string; lessons: CurriculumLesson[] }`
  - `const MATH5_TERM2: CurriculumUnit[]` — units 7–15, 55 lessons, in book order.
  - `type Placed = { grade: number | null; place: { term: number; code: string | null } | null }`
  - `groupMathVideos<T extends Placed>(videos: T[]): { units: { unit: CurriculumUnit; lessons: { lesson: CurriculumLesson; videos: T[] }[]; ready: number }[]; firstTerm: T[]; otherGrades: T[] }`
    — grade 5 + term 2 + a code in the list → that lesson; other grade 5 → `firstTerm`; grade ≠ 5 → `otherGrades`.
    Order inside a lesson / list = input order.

- [ ] **Step 1: Write the check** — asserts: 9 units numbered 7..15; 55 lessons; all codes unique and starting with their unit
  number; grouping of a fixture list: `{grade:5, place:{term:2,code:'7-3'}}` ×2 → unit 7 lesson 7-3 has 2 videos and unit 7
  `ready === 1`; `{grade:5, place:{term:1,code:'1-5'}}` and `{grade:5, place:null}` → `firstTerm.length === 2`;
  `{grade:6, place:{term:2,code:'7-3'}}` → `otherGrades.length === 1`.
- [ ] **Step 2: Run** `backend/node_modules/.bin/tsx frontend/scripts/math-curriculum-check.ts` — expected: fails (no module).
- [ ] **Step 3: Implement** the data (English titles: textbook lesson names, e.g. 7-3 "Add Fractions with Unlike Denominators",
  10-3 "Volume of Rectangular Prisms") and `groupMathVideos`.
- [ ] **Step 4: Run the check** — expected: `math curriculum check: ok`.

### Task 3: The maths lists on the Reels page

**Files:**
- Create: `frontend/src/components/MathPlaylistBrowser.tsx`
- Modify: `frontend/src/pages/ReelsPage.tsx`, `frontend/src/lib/i18n.ts`, `frontend/src/styles/theme.css`

**Interfaces:**
- Consumes: `MATH5_TERM2`, `groupMathVideos` (Task 2); `place.term` / `place.code` on feed entries (Task 1) — add both to
  the `place` type in `ReelsPage.tsx`.
- Produces: `MathPlaylistBrowser({ videos, showOtherGrades, onPlay })` where `onPlay(list: ReelSlideData[], startIndex: number, backLabel: string)`.
  Views inside it: units (Second term cards, First term card, Other grades card when `showOtherGrades`) → unit (lessons with
  Play rows or the coming-soon note) → plain list (First term / Other grades). Back buttons between views.
- ReelsPage: when `tab === 'math'` and the viewer is not a student of another grade, render the browser in `.reels-screen`
  until `onPlay`; then the Swiper plays that list from `startIndex` (Swiper `key` includes the list so it remounts), with a
  "‹ {backLabel}" button in `.reels-switch` that returns to the same browser view. Picking another tab clears it.
- i18n keys (en / ar) under `reels`: `secondTerm` Second term / الفصل الدراسي الثاني; `firstTerm` First term / الفصل الدراسي الأول;
  `otherGrades` Other grades / صفوف أخرى; `unitLabel` Unit {number} / الوحدة {number}; `lessonsReady` {ready} of {total} lessons ready /
  الدروس الجاهزة: {ready} من {total}; `videoCount` Videos: {count} / عدد المقاطع: {count}; `lessonComingSoon` (copy above);
  `videosComingSoon` Videos will be uploaded soon / ستُرفع المقاطع قريبًا; `allUnits` All units / كل الوحدات; `play` Play / تشغيل;
  `backTo` Back to {name} / رجوع إلى {name}.

- [ ] **Step 1:** Build the component and wire ReelsPage; add i18n keys and styles (reuse `.card`, existing reels colours).
- [ ] **Step 2: Verify** — `cd frontend && npx tsc -b && npm run build` pass; i18n key diff vs HEAD shows only the new keys in both sections.
- [ ] **Step 3: Verify in the browser pane** (dev server, dev_student set to grade 5 locally is not needed: patch `fetch` for
  `/reels/feed` with a fixture of 5 grade 5 maths reels — two on 7-3, one on 10-3, one term 1, one unmatched — and a grade 6
  one, then client-navigate to `/reels`): Playlists → Maths shows Second term units 7–15 with counts, unit 7 shows 7-3 with
  two Play rows and the coming-soon note elsewhere, First term lists 2, Play opens the right video, back returns to the
  unit; same in Arabic; phone width without sideways scroll.
- [ ] **Step 4:** Regenerate `math-5-s2-lessons.xlsx` with the corrected unit 7 title; refresh graphify
  (`GRAPHIFY_BACKEND=none graphify update .`). No commit until the owner asks.
