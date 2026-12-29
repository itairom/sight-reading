import { INSTRUMENT_IDS } from '../music/instrument';
import { INSTRUMENTS } from '../game/instruments';
import { h } from './dom';
import { store } from './store';
import { tuner } from './tuner';

/** Which instrument is being learnt. Piano first and widest: it is the main one. */
export function switcher() {
  return h('div', { class: 'insts' },
    h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'כלי נגינה' }, INSTRUMENT_IDS.map(id =>
      h('button', { role: 'radio', 'aria-checked': String(id === store.id), onclick: () => store.setInstrument(id) }, INSTRUMENTS[id].name))),
    store.id === 'piano' ? null : h('button', { class: 'tune-b', onclick: () => void tuner() }, 'כוון'));
}
