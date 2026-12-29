import { audio } from './audio/engine';
import { LESSONS } from './game/curriculum';
import { freezesLeft, rescue } from './game/state';
import { input } from './input/hub';
import { fill, h } from './ui/dom';
import { toast } from './ui/fx';
import { home, strip, todayPanel } from './ui/home';
import { icon } from './ui/icons';
import { onboard } from './ui/onboard';
import * as play from './ui/play';
import { practice } from './ui/practice';
import { prefs } from './ui/prefs';
import { progress } from './ui/progress';
import { store } from './ui/store';
import { switcher } from './ui/switcher';

type Tab = 'path' | 'practice' | 'progress' | 'prefs';
const TABS: { id: Tab; name: string; ic: string; make: () => { el: HTMLElement; after: () => void; off: () => void } }[] = [
  { id: 'path', name: 'המסלול', ic: 'path', make: home },
  { id: 'practice', name: 'תרגול', ic: 'bolt', make: practice },
  { id: 'progress', name: 'התקדמות', ic: 'chart', make: progress },
  { id: 'prefs', name: 'הגדרות', ic: 'gear', make: prefs },
];
const root = document.getElementById('app')!;
const main = h('main', { id: 'main' }), top = h('div', { class: 'top' }), side = h('aside', { class: 'side', 'aria-label': 'היום' }), over = h('div', { class: 'layer', hidden: true });
const nav = h('nav', { class: 'tabs', 'aria-label': 'ראשי' }, h('div', { class: 'brand', 'aria-hidden': 'true' }, 'פרימה ויסטה'),
  TABS.map(t => h('a', { href: `#${t.id}`, 'data-t': t.id }, icon(t.ic), h('span', {}, t.name))));
root.append(nav, h('div', { class: 'mid' }, top, main), side, over);

let tab: Tab = 'path', view: ReturnType<typeof home> | null = null;
let inst = store.id;
const chrome = () => { fill(top, strip(), switcher()); fill(side, ...todayPanel()); };
function open(t: Tab) {
  view?.off(); tab = t;
  const def = TABS.find(x => x.id === t)!;
  nav.querySelectorAll('a').forEach(a => { if (a.dataset.t === t) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  view = def.make(); fill(main, view.el); main.dataset.tab = t; chrome(); view.after();
}
const route = () => { const t = location.hash.slice(1) as Tab; open(TABS.some(x => x.id === t) ? t : 'path'); };

play.layer.show = el => { fill(over, el); over.hidden = false; document.body.classList.add('busy'); };
play.layer.hide = () => { fill(over); over.hidden = true; document.body.classList.remove('busy'); inst = store.id; open(tab); };
store.on(() => {
  // this person already set things up on another device
  if (store.s.onboarded && over.querySelector('.onboard')) { play.layer.hide(); return; }
  if (!over.hidden) return;
  // another instrument is another path: start at its own "continue here"
  if (store.id !== inst) { inst = store.id; open(tab); return; }
  chrome();
  // progress arriving from another device redraws the page, but never under someone changing settings
  if (tab !== 'prefs') { const y = scrollY; view?.off(); view = TABS.find(x => x.id === tab)!.make(); fill(main, view.el); view.after(); scrollTo(0, y); }
});
addEventListener('hashchange', route);

route();
if (!store.s.onboarded) onboard();
// Missed days are covered only after hearing from the other devices: yesterday may have been played there.
void store.connect().catch(() => {}).then(() => {
  if (!rescue(store.s).length) return;
  store.save();
  toast(`הקפאה שמרה על הרצף. נשארו ${freezesLeft(store.s)}`);
});
void input.resumeMidi();
if ('serviceWorker' in navigator && document.querySelector('link[rel=manifest]')) navigator.serviceWorker.register('sw.js').catch(() => {});

// Handles for driving the app from tests on this machine: http://localhost:4321/?dev
if (location.hostname === 'localhost' && location.search === '?dev') Object.assign(window, { prima: { store, input, audio, LESSONS, ...play } });
