// Plochá schémata k polím panelu (maketa panelu trámů, část 3): mnohoúhelník, čára, kóta, oblouk úhlu, terén.
// Míra nebo hrana, která patří poli, nese data-d="<klíč pole>"; náhled ji zvýrazní, když je na poli myš nebo
// kurzor (Preview.tsx). Barvy a tloušťky dávají třídy ve styles/field-picture.css. Obecné, bez závislosti
// na druhu prvku. Písmo je v jednotkách obrázku (atribut SVG), aby se zvětšovalo s obrázkem.
import { esc } from '../kit/svg-html.ts';
import { rem, type P2 } from './solids.ts';

export const f1 = (n: number): string => String(Math.round(n * 10) / 10);
export const rad = (deg: number): number => (deg * Math.PI) / 180;
const FONT = 11.5;
const FONT_SMALL = 10.5;

/** Celé číslo s mezerami po tisících („5 874“); mezera je nezlomitelná. */
export const mm = (v: number): string =>
  String(Math.round(v) || 0).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
/** Číslo s nejvýš jedním desetinným místem a čárkou („40“, „33,7“). */
export const dec1 = (v: number): string => f1(v).replace('.', ',');

export const path = (pts: readonly P2[]): string => `M${pts.map((p) => `${f1(p[0])} ${f1(p[1])}`).join('L')}`;
/** Klíč pole u dílu nebo míry; díl může patřit víc polím („fw fd color“). */
export const keyed = (k?: string): string => (k ? ` data-d="${esc(k)}"` : '');
export const poly = (cls: string, pts: readonly P2[], k?: string): string =>
  `<path class="${cls}"${keyed(k)} d="${path(pts)}Z"/>`;
export const line = (cls: string, a: P2, b: P2, k?: string): string =>
  `<path class="${cls}"${keyed(k)} d="${path([a, b])}"/>`;
/** Hrana, která se ukáže jen při zvýraznění pole `k`. */
export const hotLine = (k: string, a: P2, b: P2, cls = 'he'): string => line(cls, a, b, k);
export const spot = (p: P2, cls: string, r: number): string =>
  `<circle class="${cls}" cx="${f1(p[0])}" cy="${f1(p[1])}" r="${r}"/>`;

export type Anchor = 'start' | 'middle' | 'end';
/** Popisek; `soft` = menší tlumený (jméno okolního prvku). */
export function text(p: P2, t: string, o: { anchor?: Anchor; soft?: boolean } = {}): string {
  const cls = o.soft ? 'lb mu' : 'lb';
  const size = o.soft ? ` font-size="${FONT_SMALL}"` : '';
  return `<text class="${cls}"${size} x="${f1(p[0])}" y="${f1(p[1])}" text-anchor="${o.anchor ?? 'start'}">${esc(t)}</text>`;
}

const mid = (p: P2, anchor: Anchor, turn = '') =>
  `x="${f1(p[0])}" y="${f1(p[1])}"${turn} text-anchor="${anchor}" dominant-baseline="central"`;

export interface DimOptions {
  /** Klíč pole, kterému kóta patří. */
  readonly k?: string;
  /** Odsazení textu kolmo na kótu (px). */
  readonly side?: number;
  /** Pevné místo textu (vodorovně), místo textu podél kóty. */
  readonly at?: P2;
  readonly anchor?: Anchor;
  /** Vynášecí čáry. */
  readonly ext?: readonly (readonly [P2, P2])[];
  /** Výsledek (nezadává se) – kurzívou. */
  readonly result?: boolean;
  /** Ukáže se jen při zvýraznění svého pole. */
  readonly opt?: boolean;
}

/** Kóta mezi dvěma body se šikmými ukončeními. */
export function dim(a: P2, b: P2, label: string, o: DimOptions = {}): string {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const u: P2 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const n: P2 = [-u[1], u[0]];
  const tick = (p: P2) => {
    const d: P2 = [(u[0] + n[0]) * 2.6, (u[1] + n[1]) * 2.6];
    return path([
      [p[0] - d[0], p[1] - d[1]],
      [p[0] + d[0], p[1] + d[1]],
    ]);
  };
  const side = o.side ?? -7;
  const m: P2 = o.at ?? [(a[0] + b[0]) / 2 + n[0] * side, (a[1] + b[1]) / 2 + n[1] * side];
  let turn = (Math.atan2(u[1], u[0]) * 180) / Math.PI;
  if (turn > 90.01 || turn < -90.01) turn += 180;
  const rot = o.at ? '' : ` transform="rotate(${f1(turn)} ${f1(m[0])} ${f1(m[1])})"`;
  const ext = o.ext?.length ? `<path class="e" d="${o.ext.map((x) => path(x)).join('')}"/>` : '';
  return (
    `<g class="d${o.result ? ' res' : ''}${o.opt ? ' opt' : ''}"${keyed(o.k)}><path d="${path([a, b])}${tick(a)}${tick(b)}"/>${ext}` +
    `<text ${mid(m, o.anchor ?? 'middle', rot)}>${esc(label)}</text></g>`
  );
}

/** Oblouk úhlu od `a0` do `a1` (° proti směru hodin) s textem; `opt` = jen při zvýraznění pole. */
export function arc(
  c: P2,
  r: number,
  [a0, a1]: P2,
  label: string,
  o: { k: string; gap?: number; opt?: boolean },
): string {
  const at = (deg: number, q: number): P2 => [c[0] + q * Math.cos(rad(deg)), c[1] - q * Math.sin(rad(deg))];
  const [s, e] = [at(a0, r), at(a1, r)];
  const big = Math.abs(a1 - a0) > 180 ? 1 : 0;
  const t = at((a0 + a1) / 2, r + (o.gap ?? 11));
  return (
    `<g class="d${o.opt ? ' opt' : ''}" data-d="${esc(o.k)}">` +
    `<path d="M${f1(s[0])} ${f1(s[1])}A${f1(r)} ${f1(r)} 0 ${big} ${a1 > a0 ? 0 : 1} ${f1(e[0])} ${f1(e[1])}"/>` +
    `<text ${mid(t, 'middle')}>${esc(label)}</text></g>`
  );
}

/** Podlaha se šrafou přes celou šířku obrázku. */
export function ground(w: number, y: number): string {
  const n = Math.floor((w - 16) / 9);
  const ticks = Array.from({ length: n }, (_, i) => `M${12 + i * 9} ${f1(y + 5)}l4 -5`).join('');
  return `<path class="gl" d="M8 ${f1(y)}H${w - 8}"/><path class="glh" d="${ticks}"/>`;
}

/** Celé schéma; bez popisku je jen ozdobou dlaždice (aria-hidden). */
export function diagram(w: number, h: number, body: string, label?: string): string {
  const aria = label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"';
  const size = `width="${rem(w)}" height="${rem(h)}" viewBox="0 0 ${w} ${h}" font-size="${FONT}"`;
  return `<svg class="fp-pic fp-dia" ${size} ${aria}>${body}</svg>`;
}
