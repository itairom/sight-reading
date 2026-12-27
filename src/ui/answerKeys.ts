// Answering a multiple-choice question from a MIDI keyboard.
import { mod } from '../music/pitch';

const WHITE = [0, 2, 4, 5, 7, 9, 11];
/**
 * Which option a pressed key stands for, or -1. When the options are note names (`pcs` gives each one's
 * pitch class) the answer is that note itself; otherwise C, D, E... are the first, second, third button.
 */
export function answerOf(midi: number, count: number, pcs?: number[]): number {
  if (pcs) return pcs.indexOf(mod(midi, 12));
  const i = WHITE.indexOf(mod(midi, 12));
  return i < count ? i : -1;
}
