// Plays every lesson and every practice mode from start to finish and writes a report into the page.
(async () => {
  const P = window.prima, out = [], errs = [];
  addEventListener('error', e => !/ResizeObserver loop/.test(e.message) && errs.push(`${e.message} ${e.filename?.split('/').pop()}:${e.lineno}`));
  addEventListener('unhandledrejection', e => errs.push(`promise: ${e.reason?.stack ?? e.reason}`));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const [only, part, inst = 'piano'] = location.hash.slice(1).split(':'), [k, of] = (part || '0/1').split('/').map(Number); // e.g. #lessons:0/4:guitar
  P.store.root.onboarded = true; P.store.setInstrument(inst); if (inst !== 'piano') P.store.setInput('touch'); // headless has no microphone to grant
  P.layer.hide();
  const lessons = P.store.inst.lessons;
  const run = async (name, start, end = '.result', ms = 900000) => {
    const n = errs.length, t = performance.now();
    void start(); await wait(300);
    const stop = window.bot(0.02);
    const ok = await window.until(() => document.querySelector(end), ms); stop(); await wait(1500);
    const pct = document.querySelector('.result .facts dd')?.textContent ?? document.querySelector('.score-big')?.textContent ?? '';
    const wide = document.documentElement.scrollWidth > innerWidth;
    out.push(`${ok && errs.length === n && !wide ? 'ok  ' : 'FAIL'} ${name} ${pct} ${Math.round((performance.now() - t) / 1000)}s${ok ? '' : ` stuck at ${document.querySelector('.stage')?.dataset.step} ${document.querySelector('.prompt')?.textContent}`}${wide ? ' too wide' : ''} ${errs.slice(n).join(' | ')}`);
    if (!ok) { document.querySelector('.ib')?.click(); await wait(300); }
    P.layer.hide(); await wait(100);
  };
  if (!only || only === 'lessons') for (const l of lessons.filter((_, i) => i % of === k)) await run(`${l.id} ${l.title}`, () => P.playLesson(l));
  if (!only || only === 'modes') {
    await run('daily', () => P.playDaily()); await run('sprint', () => P.playSprint()); await run('weak', () => P.playWeak());
    await run('song tempo', () => P.playSong('minuet', 'tempo', 'both')); await run('song wait left', () => P.playSong('minuet', 'wait', inst === 'piano' ? 'l' : 'both') /* one line, one hand */);
    await run('endless', () => P.playEndless(), '.ladder');
  }
  const st = P.store.s;
  document.body.innerHTML = ''; const pre = document.createElement('pre'); pre.id = 'report';
  pre.textContent = [...out, `lessons done: ${Object.keys(st.lessons).length}, badges: ${Object.keys(st.badges).length}, rank: ${P.store.rank.name}, level: ${st.reading.rating.toFixed(2)}`].join('\n');
  document.body.append(pre);
})();
