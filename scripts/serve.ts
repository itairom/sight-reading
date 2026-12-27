// Local server for the app. `--watch` rebuilds when a source file changes.
import { watch } from 'node:fs';
import { build } from './build';

const port = Number(process.env.PORT ?? 4321);
if (process.argv.includes('--watch')) {
  await build();
  let t: Timer | undefined;
  watch('src', { recursive: true }, () => { clearTimeout(t); t = setTimeout(() => build().then(n => console.log(`rebuilt, ${Math.round(n / 1024)} KB`), e => console.error(e)), 120); });
}
Bun.serve({
  port, hostname: '127.0.0.1',
  async fetch(req) {
    const path = new URL(req.url).pathname, file = Bun.file(`dist/app${path === '/' ? '/index.html' : path}`);
    // the robot student: /bot.js on its own, or /smoke?dev to have it play the whole course
    if (path === '/bot.js') return new Response(Bun.file('tests/bot.js'));
    if (path === '/smoke') return new Response(`${await Bun.file('dist/app/index.html').text()}<script src="/bot.js"></script><script src="/smoke.js"></script>`, { headers: { 'content-type': 'text/html' } });
    if (path === '/smoke.js') return new Response(Bun.file('tests/smoke.js'));
    if (path.includes('..') || !(await file.exists())) return new Response('not found', { status: 404 });
    return new Response(file, { headers: { 'cache-control': 'no-cache' } });
  },
});
console.log(`http://localhost:${port}`);
