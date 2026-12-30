// Půdorys okna / dveří s kótami: vně nahoře, uvnitř dole. Široké okno se uprostřed přeruší vlnovkou, aby
// ostění zůstalo velké; dlaždice voleb ukazují jen levé ostění.
import { slides, type WindowType } from '@bim-light/core';
import { f1 } from '../field-picture/drawing.ts';
import { caption, clipped, hatches, picture, uid, type Mapper } from './base.ts';
import { grow, PREVIEW, type ViewSize } from './elev.ts';
import { isSolid, picParts } from './parts.ts';
import { planDims } from './plan-dims.ts';
import { planScene } from './plan-scene.ts';
import { wallDepths, type WallDepths } from './wall-edge.ts';
import { esc } from '../kit/svg-html.ts';

/** Úsek půdorysu (mm po stěně) s vlastním posunem. */
interface Zone {
  readonly x0: number;
  readonly x1: number;
  readonly m: Mapper;
}

export interface PlanFrame {
  readonly t: WindowType;
  readonly d: WallDepths;
  readonly s: number;
  readonly beside: number;
  /** Převod u levého a pravého ostění. */
  readonly left: Mapper;
  readonly right: Mapper;
  /** Kolik je vidět nad vnějším lícem (mm). */
  readonly above: number;
}

/** Délka nejširšího plného křídla; 0 = nemá plné křídlo. */
export const leafLength = (t: WindowType): number =>
  Math.max(
    0,
    ...picParts(t)
      .panels.filter(isSolid)
      .map((q) => q.rect.x1 - q.rect.x0),
  );

/** Kolik místa je potřeba před vnitřním a vnějším lícem (mm). */
function room(t: WindowType, d: WallDepths, tile: boolean): { above: number; below: number } {
  if (tile) return { above: 30, below: 40 };
  const above = (t.sills.outer.on && d.exterior ? t.sills.outer.overhang : 0) + 50;
  const len = leafLength(t);
  if (!len) return { above, below: Math.max(t.sills.inner.on ? t.sills.inner.overhang + 60 : 60, 170) };
  const sliding = picParts(t).panels.some((q) => isSolid(q) && slides(q.panel.op));
  return { above, below: sliding ? 150 : len + 40 };
}

/** Měřítko a úseky: celý otvor, nebo levé a pravé ostění s přerušením. */
function zones(t: WindowType, w: number, s0: number, beside: number, y: (s: number) => number) {
  const avail = w - 60;
  const full = t.width + 2 * beside;
  if (full * Math.min(s0, 0.3) <= avail || leafLength(t)) {
    const s = Math.min(s0, avail / full);
    const ox = 30 + (avail - full * s) / 2 + beside * s;
    const m: Mapper = (x, d) => [ox + x * s, y(s) + d * s];
    return { s, list: [{ x0: -beside, x1: t.width + beside, m }] as Zone[] };
  }
  const part = (avail - 22) / 2 / s0 - beside;
  const left: Mapper = (x, d) => [30 + (x + beside) * s0, y(s0) + d * s0];
  const right: Mapper = (x, d) => [w - 30 - (t.width + beside - x) * s0, y(s0) + d * s0];
  return {
    s: s0,
    list: [
      { x0: -beside, x1: part, m: left },
      { x0: t.width - part, x1: t.width + beside, m: right },
    ] as Zone[],
  };
}

const wave = (x: number, y0: number, y1: number): string =>
  `M${f1(x)} ${f1(y0)}q4 ${f1((y1 - y0) / 4)} 0 ${f1((y1 - y0) / 2)}t0 ${f1((y1 - y0) / 2)}`;

export function plan(t: WindowType, size: ViewSize = PREVIEW): string {
  const { w, h } = size;
  const d = wallDepths(t);
  const beside = 230;
  const { above, below } = room(t, d, false);
  const depth = above + d.total + below;
  const s0 = Math.min(0.5 * grow(size), (h - 62) / depth);
  const y = (s: number) => 40 + (h - 62 - depth * s) / 2 + above * s;
  const { s, list } = zones(t, w, s0, beside, y);
  const id = uid();
  let g = hatches(id);
  list.forEach((z, i) => {
    const body = planScene({ t, d, m: z.m, s, id, beside, swing: true });
    g += clipped(`${id}k${i}`, [z.m(z.x0, 0)[0], 0], [z.m(z.x1, 0)[0], h], body);
  });
  const [a, b] = [list[0] as Zone, list[list.length - 1] as Zone];
  if (a !== b) {
    const [y0, y1] = [a.m(0, -above)[1] + 6, a.m(0, d.total + below)[1] - 6];
    g += `<path class="brl" d="${wave(a.m(a.x1, 0)[0], y0, y1)}${wave(b.m(b.x0, 0)[0], y0, y1)}"/>`;
  }
  g += planDims({ t, d, s, beside, left: a.m, right: b.m, above });
  g += caption([6, a.m(0, 0)[1] - 9], 'vně') + caption([6, a.m(0, d.total)[1] + 10], 'uvnitř');
  return picture(w, h, g, { label: `${esc(t.name)} – půdorys ostění` });
}

/** Dlaždice volby: jen levé ostění bez kót. */
export function planTile(t: WindowType, w: number, h: number): string {
  const d = wallDepths(t);
  const beside = 190;
  const { above, below } = room(t, d, true);
  const s = Math.min(0.5, (h - 8) / (above + d.total + below));
  const y = (h - (above + d.total + below) * s) / 2;
  const m: Mapper = (x, v) => [4 + (x + beside) * s, y + (above + v) * s];
  const id = uid();
  const body = planScene({ t, d, m, s, id, beside, swing: false });
  return picture(w, h, hatches(id) + clipped(`${id}k`, [4, 0], [w - 4, h], body), { cls: 'sm' });
}
