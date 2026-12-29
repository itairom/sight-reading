// Builds two things from one source:
//   dist/app/       the installable offline app (index.html, manifest, service worker, icons)
//   dist/artifact/  the same page as a single file, for hosting on claude.ai
import { cp, mkdir, rm } from 'node:fs/promises';
import { FIREBASE } from '../src/cloud/config';

async function bundle(entry: string, small = false) {
  const out = await Bun.build({ entrypoints: [entry], target: 'browser', format: 'iife', minify: small });
  if (!out.success) throw new AggregateError(out.logs, 'build failed');
  return out.outputs[0]!.text();
}

export async function build() {
  const js = (await bundle('src/main.ts')).replaceAll('</script', '<\\/script'), css = await Bun.file('src/styles.css').text(), html = await Bun.file('src/index.html').text();
  const page = (pwa: string) => html
    .replace('<!--pwa-->', () => pwa).replace('<!--css-->', () => `<style>\n${css}</style>`).replace('<!--js-->', () => `<script>\n${js}</script>`);
  await rm('dist', { recursive: true, force: true });
  await mkdir('dist/app', { recursive: true }); await mkdir('dist/artifact', { recursive: true });
  await cp('public', 'dist/app', { recursive: true });
  const app = page('<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-192.png">');
  await Bun.write('dist/app/index.html', app);
  const cloud = FIREBASE ? await bundle('src/cloud/firebase.ts', true) : '';
  if (cloud) await Bun.write('dist/app/cloud.js', cloud);
  await Bun.write('dist/app/sw.js', (await Bun.file('scripts/sw.js').text()).replace('__VERSION__', Bun.hash(app + cloud).toString(36)).replace('/*cloud*/', cloud ? ", 'cloud.js'" : ''));
  await Bun.write('dist/artifact/index.html', page(''));
  return app.length;
}
if (import.meta.main) console.log(`built, ${Math.round((await build()) / 1024)} KB`);
