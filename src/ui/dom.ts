type Child = Node | string | number | null | undefined | false | Child[];
type Props = Record<string, unknown>;

/** Tiny element builder. `on*` props are listeners, `html` sets trusted markup, the rest are attributes. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props?: Props | null, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
    else if (k === 'html') el.innerHTML = String(v);
    else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v as Record<string, string>)) el.style.setProperty(p, x);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  add(el, kids);
  return el;
}
function add(el: Node, kids: Child[]) {
  for (const k of kids) {
    if (k === null || k === undefined || k === false) continue;
    if (Array.isArray(k)) add(el, k);
    else el.appendChild(k instanceof Node ? k : document.createTextNode(String(k)));
  }
}
export const fill = (el: Element, ...kids: Child[]) => { el.replaceChildren(); add(el, kids); return el; };
export const svgEl = (markup: string): SVGElement => { const t = document.createElement('template'); t.innerHTML = markup.trim(); return t.content.firstElementChild as SVGElement; };

export class Aborted extends Error {}
export const sleep = (ms: number, signal?: AbortSignal) => new Promise<void>((ok, no) => {
  if (signal?.aborted) return no(new Aborted());
  const t = setTimeout(ok, ms);
  signal?.addEventListener('abort', () => { clearTimeout(t); no(new Aborted()); }, { once: true });
});
/** A promise other code can settle, which also gives up when the signal aborts. */
export function defer<T>(signal: AbortSignal) {
  let ok!: (v: T) => void;
  const p = new Promise<T>((res, rej) => {
    ok = res;
    if (signal.aborted) rej(new Aborted());
    signal.addEventListener('abort', () => rej(new Aborted()), { once: true });
  });
  return { p, ok };
}
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const replay = (el: Element, cls: string) => { el.classList.remove(cls); void (el as HTMLElement).offsetWidth; el.classList.add(cls); };
