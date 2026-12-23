// Vřetenové schodiště v náhledu typu (doplněk makety, docs/editor-typu-schodiste.md): řez středem vřetena.
import { hasSpindle, stairSample, stairTypeCut, type StairSample } from '@bim-light/core';
import { comma1 } from '../beam-picture/index.ts';
import { mm } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import { Ink } from '../layer-picture/layer-shape.ts';
import { note } from '../layer-picture/notes.ts';
import type { StageSize } from '../type-editor/shell/types.ts';
import { picture, uid, type Mapper } from '../window-picture/base.ts';
import { firstPart, type StairPicture } from './keys.ts';
import { cutBody, dimOn, endMarks, floorAt } from './shapes.ts';

/** Počet výšek vzorového vřetenového schodiště. */
export const SPIRAL_RISERS = 15;

export const spiralSample = (p: StairPicture): StairSample | null =>
  hasSpindle(p.t) ? stairSample(p.m, p.t, SPIRAL_RISERS, p.floors, true) : null;

/** Vnější poloměr schodiště. */
export const spiralRadius = (s: StairSample): number => {
  const run = s.g.layout.runs[0];
  const [l, r] = run?.edges[0] ?? [];
  const c = run?.arc?.center;
  return c && l && r ? Math.max(...[l, r].map((p) => Math.hypot(p.x - c.x, p.y - c.y))) : 1000;
};

function dims(s: StairSample, map: Mapper, R: number): string {
  const spindle = firstPart(s.parts, 'member');
  const H = s.g.steps.riser;
  const top = s.g.top - s.g.bottom;
  if (!spindle) return '';
  const { diameter: d, extend } = spindle.p;
  const up = map(0, top + extend)[1] - 14;
  const row = (x: number, y: number): P2 => [map(x, 0)[0], y];
  const tall = (x: number, a: number, b: number) => [map(x, a), map(x, b)] as const;
  const [e0, e1] = tall(d / 2 + 90, top, top + extend);
  const [r0, r1] = tall(-R - 90, 0, H);
  return (
    dimOn(row(-d / 2, up), row(d / 2, up), `Ø${comma1(d)}`, { k: spindle.k, side: -9 }) +
    dimOn(e0, e1, mm(extend), { k: 'ext', side: 10 }) +
    dimOn(r0, r1, comma1(H), { k: 'rise', side: -10 })
  );
}

export function spiralSection(p: StairPicture, { w, h }: StageSize): string | null {
  const s = spiralSample(p);
  if (!s) return null;
  const R = spiralRadius(s);
  const top = s.g.top - s.g.bottom;
  const extend = firstPart(s.parts, 'member')?.p.extend ?? 0;
  const high = top + extend;
  const k = Math.min((w - 120) / (2 * R + 400), (h - 70) / (high + 200));
  const map: Mapper = (x, y) => [w / 2 + x * k, h - 24 - (y + 200) * k];
  const ink = new Ink(p.m, uid());
  const cut = ink.of(stairTypeCut(s, [-R - 50, R + 50]));
  const floor = map(0, 0);
  const spindle = s.parts.findIndex((x) => x.kind === 'member');
  const body =
    floorAt(map, [-R - 200, R + 200], 0, p.floors.foot) +
    cutBody(ink, cut, s.parts, map) +
    endMarks(cut, [spindle], map, 'foot') +
    note([map(R + 190, 0)[0], floor[1] - 11], 'nástup', 'end') +
    dims(s, map, R);
  return picture(w, h, ink.defs() + body, { label: 'Vřetenové schodiště – řez středem', cls: 'lp mp' });
}
