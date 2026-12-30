// Self-check for lib/mathCurriculum.ts (the grade 5 maths units of the second term and how videos are sorted into them).
// Run from the repo root: backend/node_modules/.bin/tsx frontend/scripts/math-curriculum-check.ts
import assert from 'node:assert/strict';
import { MATH5_TERM2, groupMathVideos } from '../src/lib/mathCurriculum';

assert.deepEqual(MATH5_TERM2.map((u) => u.number), [7, 8, 9, 10, 11, 12, 13, 14, 15]);
const codes = MATH5_TERM2.flatMap((u) => u.lessons.map((l) => l.code));
assert.equal(codes.length, 55);
assert.equal(new Set(codes).size, 55);
for (const u of MATH5_TERM2) for (const l of u.lessons) assert.ok(l.code.startsWith(`${u.number}-`) && l.titleAr && l.titleEn, l.code);

const v = (grade: number | null, place: { term: number; code: string | null } | null, id: number) => ({ grade, place, id });
const g = groupMathVideos([
  v(5, { term: 2, code: '7-3' }, 1),
  v(5, { term: 2, code: '7-3' }, 2),
  v(5, { term: 1, code: '1-5' }, 3),
  v(5, null, 4),
  v(6, { term: 2, code: '7-3' }, 5),
  v(5, { term: 2, code: '10-3' }, 6),
]);
const unit7 = g.units.find((u) => u.unit.number === 7)!;
assert.deepEqual(unit7.lessons.find((l) => l.lesson.code === '7-3')!.videos.map((x) => x.id), [1, 2]);
assert.equal(unit7.ready, 1);
assert.equal(g.units.find((u) => u.unit.number === 10)!.ready, 1);
assert.equal(g.units.find((u) => u.unit.number === 9)!.ready, 0);
assert.deepEqual(g.firstTerm.map((x) => x.id), [3, 4]);
assert.deepEqual(g.otherGrades.map((x) => x.id), [5]);
console.log('math curriculum check: ok');
