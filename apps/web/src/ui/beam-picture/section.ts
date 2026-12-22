// Průřez trámu pro Editor typů (docs/maketa-editor-typu-ostatni.md 2.4): obrys z jádra (profileShape, stejný jako
// v řezu trámem), dřevo s letokruhy, ostatní se šrafou materiálu, osy a kóty. Dlaždice tvaru a miniatura seznamu.
import {
  isSteelProfile,
  profileArea,
  profileShape,
  type BeamProfile,
  type BeamType,
  type Model,
} from '@bim-light/core';
import { dim, f1, mm, path } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import { hatchPatterns } from '../layer-picture/hatch-svg.ts';
import { note } from '../layer-picture/notes.ts';
import type { StageSize } from '../type-editor/shell/types.ts';
import { picture, uid } from '../window-picture/base.ts';

export type Section = Pick<BeamType, 'width' | 'height' | 'profile'>;

/** Desetinné číslo tloušťky („5,6“). */
export const comma1 = (v: number): string => String(Math.round(v * 10) / 10).replace('.', ',');
export const areaText = (t: Section): string => `${mm(profileArea(t.profile, t.width, t.height) / 100)} cm²`;

/** Obrysy průřezu v mm se středem v počátku, z nahoru (stojina U a rameno L vlevo jako v katalogu profilů). */
export const sectionRings = (t: Section): P2[][] =>
  profileShape(t.profile, t.width, t.height)
    .flatMap((s) => [s.outer, ...s.holes])
    .map((r) => r.map((p): P2 => [p.x - t.width / 2, p.y - t.height / 2]));

const shapeD = (rings: readonly (readonly P2[])[], at: (p: P2) => P2): string =>
  rings.map((r) => `${path(r.map(at))}Z`).join('');

/** Dřevěný plný průřez – letokruhy; ocel a jiné materiály mají šrafu. */
export const isTimber = (m: Model, t: BeamType): boolean =>
  !isSteelProfile(t.profile) && m.materials[t.materialId]?.category === 'Dřevo';

function rings(d: string, id: string, centre: P2, reach: number): string {
  const n = Math.ceil(reach / 12);
  const arcs = Array.from({ length: n }, (_, i) => 14 + i * 12)
    .map((r) => `<circle class="hs" cx="${f1(centre[0])}" cy="${f1(centre[1])}" r="${r}"/>`)
    .join('');
  return `<clipPath id="${id}b"><path d="${d}"/></clipPath><g clip-path="url(#${id}b)">${arcs}</g>`;
}

function hatched(m: Model, t: BeamType, d: string, id: string): string {
  const h = m.display.hatches[m.materials[t.materialId]?.hatchId ?? ''];
  if (!h || h.solid) return '';
  const p = hatchPatterns(h, `${id}h`);
  const fills = p.ids.map((x) => `<path fill-rule="evenodd" style="fill:url(#${x})" d="${d}"/>`);
  return `<defs>${p.defs}</defs>${fills.join('')}`;
}

type Box = Readonly<Record<'x0' | 'x1' | 'y0' | 'y1' | 's', number>>;

/** Kóty tlouštěk: stojina (jekl a úhelník jediná tloušťka) a příruba. */
function thickness(p: BeamProfile, { x0, x1, y0, y1, s }: Box): string {
  if (p.kind === 'rect') return '';
  const y = (y0 + y1) / 2 + 40;
  const t = p.kind === 'rhs' || p.kind === 'l' ? p.t : p.tw;
  const a = p.kind === 'ipe' ? (x0 + x1) / 2 - (t * s) / 2 : x0;
  const b = a + t * s;
  const web = dim([a, y], [b, y], comma1(t), { k: 'tw', at: [b + 20, y] });
  if (p.kind === 'rhs' || p.kind === 'l') return web;
  const yf = y0 + p.tf * s;
  const flange = dim([x0 - 16, yf], [x0 - 16, y0], comma1(p.tf), {
    k: 'tf',
    at: [x0 - 36, y0 + 9],
    ext: [y0, yf].map((v): [P2, P2] => [
      [x0 - 20, v],
      [x0 - 4, v],
    ]),
  });
  return web + flange;
}

function sizes(t: Section, { x0, x1, y0, y1 }: Box): string {
  const across = dim([x0, y1 + 34], [x1, y1 + 34], mm(t.width), {
    k: 'b',
    side: 10,
    ext: [x0, x1].map((x): [P2, P2] => [
      [x, y1 + 6],
      [x, y1 + 38],
    ]),
  });
  const upright = dim([x1 + 36, y1], [x1 + 36, y0], mm(t.height), {
    k: 'h',
    side: 11,
    ext: [y0, y1].map((y): [P2, P2] => [
      [x1 + 6, y],
      [x1 + 40, y],
    ]),
  });
  return across + upright;
}

/** Velký náhled průřezu. */
export function sectionPicture(m: Model, t: BeamType, { w, h }: StageSize): string {
  const id = uid();
  const s = Math.min((h - 150) / t.height, (w - 260) / t.width, 2.2);
  const [cx, cy] = [w / 2 - 12, h / 2 + 4];
  const [hw, hh] = [(t.width * s) / 2, (t.height * s) / 2];
  const box: Box = { x0: cx - hw, x1: cx + hw, y0: cy - hh, y1: cy + hh, s };
  const d = shapeD(sectionRings(t), ([x, z]) => [cx + x * s, cy - z * s]);
  const fill = isTimber(m, t)
    ? rings(d, id, [cx - 0.2 * hw, cy + 1.24 * hh], t.height * s * 1.5 + hw)
    : hatched(m, t, d, id);
  const edge = (k: string, line: string) => `<path class="he" data-d="${k}" d="${line}"/>`;
  const { x0, x1, y0, y1 } = box;
  const body =
    `<path class="bc" fill-rule="evenodd" d="${d}"/>${fill}` +
    `<path class="lo lo1" d="${d}"/><g data-d="shape"><path class="hz" fill-rule="evenodd" d="${d}"/></g>` +
    `<path class="ax" d="M${f1(cx)} ${f1(y0 - 22)}V${f1(y1 + 22)}M${f1(x0 - 22)} ${f1(cy)}H${f1(x1 + 22)}"/>` +
    edge('b', `M${f1(x0)} ${f1(y1)}H${f1(x1)}`) +
    edge('h', `M${f1(x1)} ${f1(y0)}V${f1(y1)}`) +
    sizes(t, box) +
    thickness(t.profile, box) +
    note([x0 - 30, y1 + 34], 'plocha', 'end') +
    `<text class="lb ar" x="${f1(x0 - 30)}" y="${f1(y1 + 50)}" text-anchor="end" dominant-baseline="central">${areaText(t)}</text>`;
  return picture(w, h, body, { label: 'Průřez trámu', cls: 'lp mp' });
}

/** Tenké stěny profilu se v miniatuře zesílí, aby byly vidět. */
function bold(p: BeamProfile, min: number): BeamProfile {
  if (p.kind === 'rect') return p;
  if (p.kind === 'rhs' || p.kind === 'l') return { ...p, t: Math.max(p.t, min) };
  return { ...p, tw: Math.max(p.tw, min), tf: Math.max(p.tf, min) };
}

/** Miniatura do seznamu typů: skutečný poměr stran, řezivo s úhlopříčkami. */
export function sectionThumb(t: Section): string {
  const s = 26 / Math.max(t.width, t.height);
  const shown = { ...t, profile: bold(t.profile, 2.6 / s) };
  const at = ([x, z]: P2): P2 => [17 + x * s, 17 - z * s];
  const [a, b] = [at([-t.width / 2, t.height / 2]), at([t.width / 2, -t.height / 2])];
  const cross = `${path([a, b])}${path([
    [b[0], a[1]],
    [a[0], b[1]],
  ])}`;
  const body =
    `<path class="yc" fill-rule="evenodd" d="${shapeD(sectionRings(shown), at)}"/>` +
    (t.profile.kind === 'rect' ? `<path class="yc" d="${cross}"/>` : '');
  return picture(34, 34, body, { cls: 'lp sm' });
}

const TILE: Readonly<Record<BeamProfile['kind'], Section>> = {
  rect: { width: 60, height: 100, profile: { kind: 'rect' } },
  rhs: { width: 60, height: 100, profile: { kind: 'rhs', t: 12 } },
  ipe: { width: 60, height: 100, profile: { kind: 'ipe', tw: 12, tf: 12 } },
  u: { width: 46, height: 100, profile: { kind: 'u', tw: 12, tf: 12 } },
  l: { width: 70, height: 70, profile: { kind: 'l', t: 12 } },
};
/** Dlaždice tvaru průřezu. */
export function shapeTile(kind: BeamProfile['kind']): string {
  const d = shapeD(sectionRings(TILE[kind]), ([x, z]) => [28 + x * 0.36, 22 - z * 0.36]);
  return picture(56, 44, `<path class="yc" fill-rule="evenodd" d="${d}"/>`, { cls: 'lp sm' });
}
