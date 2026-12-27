import { expect, test } from 'bun:test';
import { answerOf } from '../src/ui/answerKeys';

test('white keys pick buttons by position, in any octave', () => {
  expect([60, 62, 64].map(m => answerOf(m, 3))).toEqual([0, 1, 2]);
  expect([36, 86].map(m => answerOf(m, 3))).toEqual([0, 1]);
  expect(answerOf(65, 3)).toBe(-1);
  expect(answerOf(61, 3)).toBe(-1);
});
test('a note-name question is answered by playing that note', () => {
  expect(answerOf(79, 3, [0, 7, 4])).toBe(1);
  expect(answerOf(62, 3, [0, 7, 4])).toBe(-1);
});
