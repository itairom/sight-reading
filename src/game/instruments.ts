// One entry per instrument: what it studies and how its progress is shown.
import type { InstId } from '../music/instrument';
import { LEVELS } from '../music/generate';
import { LESSONS, type Lesson, type World, WORLDS } from './curriculum';
import { GUITAR_LEVELS, GUITAR_WORLDS } from './guitar';
import { TRUMPET_LEVELS, TRUMPET_WORLDS } from './trumpet';

export interface Instrument {
  id: InstId; name: string;
  /** "place the device next to the ..." */
  the: string;
  worlds: World[]; lessons: Lesson[];
  levels: typeof LEVELS;
  /** Notes to practise before anything has been learnt. */
  firstNotes: string[];
  /** Lowest and highest diatonic step drawn on the mastery map, per clef. */
  maps: { clef: 'G' | 'F'; from: number; to: number }[];
}
const make = (x: Omit<Instrument, 'lessons'>): Instrument => ({ ...x, lessons: x.worlds.flatMap(w => w.lessons) });

export const INSTRUMENTS: Record<InstId, Instrument> = {
  piano: { id: 'piano', name: 'פסנתר', the: 'פסנתר', worlds: WORLDS, lessons: LESSONS, levels: LEVELS, firstNotes: ['G:C4', 'G:D4', 'G:E4'], maps: [{ clef: 'G', from: 26, to: 42 }, { clef: 'F', from: 14, to: 30 }] },
  guitar: make({ id: 'guitar', name: 'גיטרה', the: 'גיטרה', worlds: GUITAR_WORLDS, levels: GUITAR_LEVELS, firstNotes: ['G:E5', 'G:F5', 'G:G5'], maps: [{ clef: 'G', from: 23, to: 40 }] }),
  trumpet: make({ id: 'trumpet', name: 'חצוצרה', the: 'חצוצרה', worlds: TRUMPET_WORLDS, levels: TRUMPET_LEVELS, firstNotes: ['G:C4', 'G:D4', 'G:E4'], maps: [{ clef: 'G', from: 25, to: 40 }] }),
};
