import { audio } from '../audio/engine';
import { input } from '../input/hub';
import { STRINGS } from '../music/instrument';
import { pitchName, spell } from '../music/pitch';
import { fill, h } from './dom';
import { dialog, toast } from './fx';
import { store } from './store';

/** A tuner for the instruments that need one. Listens while the dialog is open. */
export async function tuner() {
  audio.unlock();
  if (await input.startMic() !== 'on') { toast('אין גישה למיקרופון'); return; }
  const guitar = store.id === 'guitar', names = store.s.settings.names, t = input.transpose;
  const note = h('b', { class: 'tn-note' }, '–'), needle = h('i'), text = h('p', { class: 'soft', role: 'status' }, guitar ? 'פרטו מיתר אחד' : 'החזיקו צליל ארוך');
  const strings = guitar ? h('div', { class: 'tn-strings', dir: 'ltr' }, STRINGS.map((m, i) => h('button', { 'aria-label': `השמעת מיתר ${6 - i}`, onclick: () => audio.play(m, { dur: 1.6, force: true }) }, pitchName(spell(m), names), h('small', {}, String(6 - i))))) : null;
  const still: number[] = [];
  let timer = 0;
  const tick = () => {
    if (!note.isConnected) { clearInterval(timer); input.stopMic(); return; }
    const p = input.pitchNow();
    if (!p || p.clarity < 0.9) return;
    // the string being tuned is the nearest open one; any other instrument aims at the nearest note
    const exact = 69 + 12 * Math.log2(p.freq / 440);
    const aim = guitar ? STRINGS.map(m => m + t).reduce((a, b) => (Math.abs(b - exact) < Math.abs(a - exact) ? b : a)) : Math.round(exact);
    still.push((exact - aim) * 100); if (still.length > 5) still.shift();
    const cents = [...still].sort((a, b) => a - b)[Math.floor(still.length / 2)]!, ok = Math.abs(cents) <= 8;
    const written = aim - t;
    fill(note, pitchName(spell(written), names));
    needle.style.left = `${50 + Math.max(-50, Math.min(50, cents))}%`;
    note.parentElement!.classList.toggle('good', ok);
    fill(text, ok ? 'מכוון' : cents < 0 ? (guitar ? 'נמוך. מתחו את המיתר' : 'נמוך. חזקו את האוויר או קצרו את הצינור') : guitar ? 'גבוה. שחררו את המיתר' : 'גבוה. הרפו או האריכו את הצינור');
    strings?.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', STRINGS[i]! + t === aim));
  };
  dialog(close => [h('h2', {}, guitar ? 'כיוון הגיטרה' : 'כיוון החצוצרה'), h('div', { class: 'tn' }, note, h('div', { class: 'tn-scale', dir: 'ltr' }, needle)), text, strings,
    guitar ? null : h('p', { class: 'soft small' }, 'השם שמוצג הוא כפי שכתוב בדף. בפסנתר זה נשמע טון אחד נמוך יותר.'),
    h('button', { class: 'go', onclick: () => { clearInterval(timer); input.stopMic(); close(); } }, 'סיימתי')].filter(Boolean) as Node[], 'center');
  timer = window.setInterval(tick, 80);
}
