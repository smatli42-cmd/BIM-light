// Společné díly kresby oken a dveří pro Editor typů (docs/maketa-editor-typu.md, část 3): plátno, šrafy,
// popisky a převod bodů jádra. Obecné kóty a čáry jsou ve field-picture/drawing.ts, barvy ve
// styles/window-picture.css. Všechno v mm typu, obrázek v px při velikosti rozhraní Střední.
import type { Vec2 } from '@bim-light/core';
import { f1, keyed, path, poly } from '../field-picture/drawing.ts';
import { rem, type P2 } from '../field-picture/solids.ts';

/** Převod bodu kresby (mm) na obrázek (px). */
export type Mapper = (a: number, b: number) => P2;

export const points = (v: readonly Vec2[]): P2[] => v.map((p) => [p.x, p.y]);
export const mapped = (pts: readonly P2[], m: Mapper): P2[] => pts.map((p) => m(p[0], p[1]));
export const corners = (a0: number, b0: number, a1: number, b1: number): P2[] => [
  [a0, b0],
  [a1, b0],
  [a1, b1],
  [a0, b1],
];

/** Obdélník mezi dvěma body obrázku (px). */
export const rect = (cls: string, a: P2, b: P2, k?: string): string =>
  poly(cls, corners(a[0], a[1], b[0], b[1]), k);
export const pline = (cls: string, pts: readonly P2[], k?: string): string =>
  `<path class="${cls}"${keyed(k)} d="${path(pts)}"/>`;
/** Prstenec (rám, křídlo): vnější a vnitřní obrys. */
export const ring = (cls: string, a: readonly P2[], b: readonly P2[], k?: string): string =>
  `<path class="${cls}" fill-rule="evenodd"${keyed(k)} d="${path(a)}Z${path(b)}Z"/>`;
export const circle = (cls: string, p: P2, r: number, k?: string): string =>
  `<circle class="${cls}"${keyed(k)} cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(r)}"/>`;

/** Tlumený popisek okolí („vně“, „uvnitř“). */
export const caption = (p: P2, t: string, anchor: 'start' | 'end' = 'start'): string =>
  `<text class="lb mu" font-size="10.5" x="${f1(p[0])}" y="${f1(p[1])}" text-anchor="${anchor}" dominant-baseline="central">${t}</text>`;

let seq = 0;
/** Jméno pro šrafy a ořez jednoho obrázku (na stránce je obrázků víc). */
export const uid = (): string => `wp${++seq}`;

export type Hatch = 'm' | 'i' | 'c';
/** Vzory šraf obrázku: m zdivo, i zateplení, c beton. */
export function hatches(id: string): string {
  const diag = (k: Hatch, turn: number, cls: string) =>
    `<pattern id="${id}${k}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(${turn})">` +
    `<rect class="${cls}b" width="6" height="6"/><path class="${cls}l" d="M0 0v6"/></pattern>`;
  const concrete =
    `<pattern id="${id}c" width="7" height="7" patternUnits="userSpaceOnUse"><rect class="cb" width="7" height="7"/>` +
    '<circle class="cd" cx="1.6" cy="1.8" r=".75"/><circle class="cd" cx="5" cy="5.2" r=".6"/></pattern>';
  return `<defs>${diag('m', 45, 'h')}${diag('i', -45, 'i')}${concrete}</defs>`;
}
/** Vyplněný díl se šrafou. */
export const hatched = (pts: readonly P2[], id: string, kind: Hatch, k?: string): string =>
  `<path class="ws"${keyed(k)} style="fill:url(#${id}${kind})" d="${path(pts)}Z"/>`;

/** Část obrázku oříznutá na svislý / vodorovný pás (přerušený řez, půdorys). */
export const clipped = (id: string, a: P2, b: P2, body: string): string =>
  `<clipPath id="${id}"><rect x="${f1(a[0])}" y="${f1(a[1])}" width="${f1(b[0] - a[0])}" height="${f1(b[1] - a[1])}"/>` +
  `</clipPath><g clip-path="url(#${id})">${body}</g>`;

export interface PictureOptions {
  /** Popis pro čtečku; bez něj je obrázek jen ozdobou (dlaždice s názvem). */
  readonly label?: string;
  readonly cls?: string;
  /** Výřez [x, y] v měřítku 1 : 1 (dlaždice). */
  readonly at?: P2;
}

export function picture(w: number, h: number, body: string, o: PictureOptions = {}): string {
  const aria = o.label ? `role="img" aria-label="${o.label}"` : 'aria-hidden="true"';
  const box = `${f1(o.at?.[0] ?? 0)} ${f1(o.at?.[1] ?? 0)} ${f1(w)} ${f1(h)}`;
  return (
    `<svg class="fp-pic wp ${o.cls ?? ''}" width="${rem(w)}" height="${rem(h)}" viewBox="${box}" ` +
    `font-size="11.5" ${aria}>${body}</svg>`
  );
}

/** Text do atributu a obrázku (název typu píše uživatel). */
export const esc = (t: string): string =>
  t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
