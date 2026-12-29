// Drives the real app in headless Chrome with a robot student: every lesson and every practice mode.
// Needs `bun run dev` running. Optional argument: window size, e.g. `bun run smoke 860,412`.
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', size = process.argv[2] ?? '412,860';
async function part(what: string) {
  const dir = `${process.env.TMPDIR ?? '/tmp'}/prima-smoke-${what.replace(/\W/g, '-')}-${Date.now()}`;
  const p = Bun.spawn([chrome, '--headless', '--disable-gpu', '--mute-audio', `--window-size=${size}`, `--user-data-dir=${dir}`, '--virtual-time-budget=90000000', '--dump-dom', `http://localhost:${process.env.PORT ?? 4321}/smoke?dev#${what}`], { stdout: 'pipe', stderr: 'ignore' });
  const html = await new Response(p.stdout).text();
  return /<pre id="report">([\s\S]*?)<\/pre>/.exec(html)?.[1] ?? `FAIL ${what}: the page did not finish`;
}
const N = 4, all = (await Promise.all([part('modes'), ...Array.from({ length: N }, (_, i) => part(`lessons:${i}/${N}`)), ...['guitar', 'trumpet'].flatMap(x => [part(`modes::${x}`), part(`lessons::${x}`)])])).join('\n').split('\n');
console.log(all.sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).join('\n'));
process.exit(all.some(l => l.startsWith('FAIL')) ? 1 : 0);
export {};
