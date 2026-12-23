// Vikýř zepředu (docs/maketa-editor-typu-ostatni.md 2.7): čelo s oknem, kraje bočnic a střecha vikýře na hlavní střeše.
import { dormerSample, dormerUnder, roofRise } from '@bim-light/core';
import { dim, f1, mm } from '../field-picture/drawing.ts';
import type { StageSize } from '../type-editor/shell/types.ts';
import { picture, rect, type Mapper } from '../window-picture/base.ts';
import { elevationBody } from '../window-picture/elev-body.ts';
import { seenOutside } from '../window-picture/parts.ts';
import type { DormerPicture } from './keys.ts';

/** Kus hlavní střechy kolem vikýře (mm): po stranách, pod čelem a nad vikýřem; rozteč řad krytiny. */
const AROUND = { side: 1300, below: 750, above: 420 } as const;
const [COURSE, SEAM] = [210, 330];

export function frontPicture(p: DormerPicture, { w, h }: StageSize): string {
  const s = dormerSample(p.m, p.t);
  const { g, model, dormer } = s;
  const { overhangFront, overhangSide, width } = dormer.settings;
  const half = width / 2;
  const eave = dormerUnder(g, g.vf - overhangFront);
  const top = dormerUnder(g, g.vHole) + roofRise(model, g.spec.roofTypeId, g.tanDormer);
  const [low, high] = [g.zf - AROUND.below, top + AROUND.above];
  const side = half + AROUND.side;
  const k = Math.min((w - 90) / (2 * side), (h - 90) / (high - low));
  const map: Mapper = (x, z) => [w / 2 + x * k, (h + (high - low) * k) / 2 + 8 - (z - low) * k];
  const lines = (n: number, d: (i: number) => string, cls: string) =>
    `<path class="${cls}" d="${Array.from({ length: n }, (_, i) => d(i)).join('')}"/>`;
  const courses = lines(
    Math.floor((high - low) / COURSE),
    (i) => {
      const [a, b] = [map(-side, low + (i + 1) * COURSE), map(side, 0)];
      return `M${f1(a[0])} ${f1(a[1])}H${f1(b[0])}`;
    },
    'en0 dc-course',
  );
  const edge = half + overhangSide;
  const seams = lines(
    Math.ceil((2 * edge) / SEAM) - 1,
    (i) => {
      const [a, b] = [map(-edge + (i + 1) * SEAM, top), map(0, eave)];
      return `M${f1(a[0])} ${f1(a[1])}V${f1(b[1])}`;
    },
    'll',
  );
  let window = '';
  if (s.window) {
    const { opening, type } = s.window;
    const [x0, z0] = [-opening.width / 2, g.zf + opening.sill];
    const at: Mapper = (x, z) => map(x0 + x, z0 + z);
    window = `<g class="dc-window">${elevationBody(seenOutside(type), at, k, 1, { bare: true }).svg}</g>`;
  }
  const strip = (a: number, b: number) => rect('m2', map(a, g.zf), map(b, g.refZ));
  const [a, b] = [map(-half, g.zf), map(half, g.zf)];
  const body =
    rect('en2', map(-side, low), map(side, high)) +
    courses +
    `<g data-d="front">${strip(-half, half)}</g>` +
    `<g data-d="side">${strip(-half, -half + g.tc)}${strip(half - g.tc, half)}</g>` +
    window +
    `<g data-d="roof">${rect('m2', map(-edge, eave), map(edge, top))}${seams}</g>` +
    dim([a[0], a[1] + 26], [b[0], b[1] + 26], mm(width), { result: true, side: 10 });
  return picture(w, h, body, { label: 'Vikýř – pohled zepředu', cls: 'lp mp' });
}
