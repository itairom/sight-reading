// Builds two things from one source:
//   dist/app/       the installable offline app (index.html, manifest, service worker, icons)
//   dist/artifact/  the same page as a single file, for hosting on claude.ai
import { cp, mkdir, rm } from 'node:fs/promises';

export async function build() {
  const out = await Bun.build({ entrypoints: ['src/main.ts'], target: 'browser', format: 'iife', minify: { whitespace: false, identifiers: false, syntax: false } });
  if (!out.success) throw new AggregateError(out.logs, 'build failed');
  const js = (await out.outputs[0]!.text()).replaceAll('</script', '<\\/script'), css = await Bun.file('src/styles.css').text(), html = await Bun.file('src/index.html').text();
  const page = (pwa: string) => html
    .replace('<!--pwa-->', () => pwa).replace('<!--css-->', () => `<style>\n${css}</style>`).replace('<!--js-->', () => `<script>\n${js}</script>`);
  await rm('dist', { recursive: true, force: true });
  await mkdir('dist/app', { recursive: true }); await mkdir('dist/artifact', { recursive: true });
  await cp('public', 'dist/app', { recursive: true });
  const app = page('<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-192.png">');
  await Bun.write('dist/app/index.html', app);
  await Bun.write('dist/app/sw.js', (await Bun.file('scripts/sw.js').text()).replace('__VERSION__', Bun.hash(app).toString(36)));
  await Bun.write('dist/artifact/index.html', page(''));
  return app.length;
}
if (import.meta.main) console.log(`built, ${Math.round((await build()) / 1024)} KB`);
