# Maths playlists by term, unit and lesson (grade 5) — design

**Why.** A grade 5 student should be able to find the video for the lesson they are doing in class, in book order, and see
clearly which lessons have no video yet. The layout has to be simple and easy to follow.

**What the student sees** (Reels → Playlists → Maths, grade 5):
- Two groups. **Second term**: units 7–15 in book order, each card "Unit N · title" and "X of Y lessons ready".
  **First term**: one card, "N videos".
- Opening a unit lists its lessons in book order (code + title in the site's language). A lesson with videos shows a
  Play row per video; a lesson without one says "This lesson's video will be uploaded soon" / «سيُرفع فيديو هذا الدرس قريبًا».
- Opening First term lists its videos.
- Tapping a video opens the normal reel player on it; swiping goes through that unit's (or that list's) videos in order;
  a back button returns to the list. Quizzes, likes and points work as now.

**Rules**
- Units and lessons: units 7–9 from the owner's Excel (`math-5-s2-lessons.xlsx`), units 10–15 from the question bank
  (`backend/question-bank/math-5-2.md`, the same book's part B). Arabic titles as in those sources; English titles
  written from the textbook's lesson names (owner may correct).
- A video's lesson comes from the existing automatic matcher (`curriculumPlace`, title and script words vs. the bank).
  A grade 5 maths video that matches a second-term lesson goes under it; anything else goes to First term.
- Students of grade 5 see this view. Teachers, admins and accounts with no grade see it too, plus a plain "Other grades"
  list for maths videos of other grades. Students of other grades, other subjects and "For you" are unchanged.
- No database change.

**Approaches considered**
- Curriculum list in the site code + automatic matching (**picked**: no database change, matches what is on the site).
- Teacher picks the lesson when uploading: needs a new database field; not asked for.
- Admin-uploaded curriculum: more than one term needs.

**Known limits**
- Matching is by words, so a vaguely titled video can land in the wrong lesson or in First term; renaming it to the
  book's lesson name fixes it. Lessons with the same name in several units (e.g. "النمذجة في الرياضيات") rely on the
  unit words in the title or script.

**Left to the builder**: styling within the existing Reels look; the English wording of the labels.
