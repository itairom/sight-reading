// Paste into the page at /?dev. Plays whatever the app asks for, like a (mostly) good student.
// The app tells the listener which notes it expects: that is how the robot knows what to play.
window.botWant = [];
Object.defineProperty(window.prima.input, 'tracker', { get: () => ({ expect(sounding) { const m = sounding.map(x => x - window.prima.input.transpose); window.botWant = m; window.botHook?.(m); }, process() { return []; }, level: 0 }), set() {} });
window.bot = (miss = 0) => {
  const { input } = window.prima; let want = window.botWant ?? [], seen = new Map(), last = null, at = 0;
  window.botHook = m => { want = m; };
  const press = m => { input.press(Math.random() < miss ? m + 1 : m, 'touch', .6); setTimeout(() => input.release(m), 120); };
  const id = setInterval(() => {
    const tempo = document.querySelector('.ph'), go = [...document.querySelectorAll('.layer .go')].find(b => b.offsetParent);
    if (document.querySelector('.result')) { clearInterval(id); return; }
    if (go) { go.click(); seen.clear(); want = window.botWant = []; return; }
    const ch = [...document.querySelectorAll('.choice:not(:disabled)')];
    if (ch.length) { ch[Math.floor(Math.random() * ch.length)].click(); return; }
    if (tempo && document.querySelector('.pad')) { // rhythm: tap when the playhead reaches a note
      const p = tempo.getBoundingClientRect(), n = [...document.querySelectorAll('.n')].find(x => !seen.has(x.dataset.id)), r = n?.getBoundingClientRect();
      if (r && !document.querySelector('.count') && p.bottom > r.top && p.top < r.bottom && p.left + p.width / 2 > r.left) { seen.set(n.dataset.id, 1); if (!/ (ok|loose)/.test(n.getAttribute('class'))) press(72); }
    } else if (tempo) {
      for (const m of want) if (!seen.has(m)) { seen.set(m, 1); setTimeout(() => press(m), 235); }
      for (const m of [...seen.keys()]) if (!want.includes(m)) seen.delete(m);
    } else if (want.length && performance.now() - at > (want !== last ? 220 : 500)) { last = want; at = performance.now(); want.forEach(press); }
  }, 40);
  return () => clearInterval(id);
};
window.until = async (f, ms = 20000) => { const t = performance.now(); while (performance.now() - t < ms) { if (f()) return true; await new Promise(r => setTimeout(r, 40)); } return false; };
/** Play lesson i until a step of the given kind (or a selector) shows up, then stop. */
window.goTo = async (i, step, extra = 500) => {
  window.stop?.(); window.prima.playLesson(window.prima.LESSONS[i]); await new Promise(r => setTimeout(r, 300)); window.stop = window.bot(0);
  const ok = await window.until(() => document.querySelector('.stage')?.dataset.step === step || document.querySelector(step), 28000);
  window.stop(); await new Promise(r => setTimeout(r, extra)); return ok;
};
