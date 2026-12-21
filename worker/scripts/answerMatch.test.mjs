// Unit tests for grading typed quiz answers: npm test.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isAccepted, normalizeAnswer } from '../src/lib/answerMatch.ts'

const same = (typed, accepted) => assert.equal(isAccepted(typed, [accepted]), true, `${typed} = ${accepted}`)
const different = (typed, accepted) => assert.equal(isAccepted(typed, [accepted]), false, `${typed} ≠ ${accepted}`)

test('ignores diacritics and tatweel', () => {
  same('الوضوء', 'الوُضُوءُ')
  same('هذا', 'هٰذا')
  same('محـــمد', 'محمد')
})

test('ignores hamza on alef, ة/ه and ى/ي', () => {
  same('ابو بكر', 'أبو بكر')
  same('الاسلام', 'الإسلام')
  same('القران', 'القرآن')
  same('الصلاه', 'الصلاة')
  same('موسي', 'موسى')
})

test('ignores extra spaces, punctuation and digit style', () => {
  same('  أبو   بكر. ', 'أبو بكر')
  same('٥', '5')
  same('۵', '5')
  same('«بسم الله»', 'بسم الله')
})

test('ignores a space after the conjunction و', () => {
  same('أشهد و أشهد', 'أشهد وأشهد')
  same('وضوء', 'وضوء')
  different('و', 'وضوء')
})

test('any accepted answer counts', () => {
  assert.equal(isAccepted('أبو بكر', ['أبو بكر الصديق', 'أبو بكر']), true)
})

test('other spelling differences are wrong', () => {
  different('الوضو', 'الوضوء')
  different('أبو بكر الصديق', 'أبو بكر')
  different('عمر', 'أبو بكر')
  different('15', '5')
})

test('an empty or punctuation-only answer is never accepted', () => {
  assert.equal(normalizeAnswer(' ؟! ً'), '')
  assert.equal(isAccepted('...', ['؟']), false)
})
