// Self-check for curriculumPlace (lib/questionBank.ts): a video's text is matched to a bank lesson, and the Reels maths playlists
// group by the lesson's term and code ("7-3"). Run: npx tsx scripts/curriculum-place-check.ts
import assert from 'node:assert/strict';
import { curriculumPlace } from '../src/lib/questionBank.js';

const at = (text: string) => curriculumPlace('math', 5, text);

assert.deepEqual(pick(at('جمع الكسور الاعتيادية ذات المقامات المختلفة')), { term: 2, code: '7-3' });
assert.deepEqual(pick(at('حجم أشباه المكعب')), { term: 2, code: '10-3' });
assert.deepEqual(pick(at('مقارنة الكسور العشرية')), { term: 1, code: '1-5' });
assert.equal(at('كرة القدم في قطر'), null);

function pick(place: ReturnType<typeof at>) {
  return place && { term: place.term, code: place.code };
}
console.log('curriculum place check: ok');
