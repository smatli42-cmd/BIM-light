// Podélný řez vikýřem (docs/maketa-editor-typu-ostatni.md 2.7): čelo a střecha vikýře z typů, bočnice v pohledu,
// hlavní střecha a strop šedě. Rozměry jsou vzorové – má je každý vikýř svoje.
import { dormerSample, dormerTypeCut, mainTop, type FillSlice, type TypeCutPart } from '@bim-light/core';
import { dim, f1, mm, path } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import { Ink, layerShape, typeOutline } from '../layer-picture/layer-shape.ts';
import { breakEdge, note } from '../layer-picture/notes.ts';
import type { StageSize } from '../type-editor/shell/types.ts';
import { picture, points, mapped, uid, type Mapper } from '../window-picture/base.ts';
import type { DormerPicture } from './keys.ts';

/** Co je vidět před čelem a za úžlabím a pod podlahou (mm). */
const AROUND = { front: -150, back: 500, below: 420 } as const;

const shape = (cls: string, pts: readonly P2[]) => `<path class="${cls}" d="${path(pts)}Z"/>`;

function window(fill: readonly FillSlice[], map: Mapper): string {
  const glass = new Set(['glass', 'panel']);
  return fill.map((x) => shape(glass.has(x.role) ? 'gls' : 'en2', mapped(points(x.ring), map))).join('');
}

/** Přerušení hlavní střechy nebo stropu na kraji výřezu. */
function edgeAt(parts: readonly TypeCutPart[], v: number, out: number, map: Mapper): string {
  const ys = parts.flatMap((e) => e.shapes.flatMap((q) => q.outer)).filter((q) => Math.abs(q.x - v) < 2);
  if (!ys.length) return '';
  const at = (y: number, by: number): P2 => [map(v, y)[0], map(v, y)[1] + by];
  const [lo, hi] = [Math.min(...ys.map((q) => q.y)), Math.max(...ys.map((q) => q.y))];
  return breakEdge(at(hi, -10), at(lo, 10), [out, 0]);
}

export function sectionPicture(p: DormerPicture, { w, h }: StageSize): string {
  const s = dormerSample(p.m, p.t);
  const { g } = s;
  const [v0, v1] = [AROUND.front, g.vHole + AROUND.back];
  const ink = new Ink(p.m, uid());
  const c = ink.of(dormerTypeCut(s, v0, v1));
  const top = mainTop(g, v1) + 60;
  const k = Math.min((w - 90) / (v1 - v0), (h - 74) / (top + AROUND.below));
  const map: Mapper = (x, y) => [(w - (v1 - v0) * k) / 2 + (x - v0) * k, h - 34 - (y + AROUND.below) * k];
  const cheek = mapped(points(c.cheek), map);
  const side = `<g data-d="side">${shape('bf', cheek)}${shape('lo lo1', cheek)}${shape('hz', cheek)}</g>`;
  const ends = [c.floor, c.env.filter((e) => !c.floor.includes(e))]
    .flatMap((list) => [edgeAt(list, v0, -9, map), edgeAt(list, v1, 9, map)])
    .join('');
  const x = map(g.vf, 0)[0] - 26;
  const [za, zb] = [map(0, g.zf)[1], map(0, g.refZ)[1]];
  const height = dim([x, za], [x, zb], mm(g.refZ - g.zf), {
    ...{ result: true, side: -10 },
    ext: [
      [
        [x - 4, za],
        [map(g.vf, 0)[0] - 3, za],
      ],
    ],
  });
  const middle = (c.cheek[0]?.x ?? 0) + ((c.cheek[1]?.x ?? 0) - (c.cheek[0]?.x ?? 0)) * 0.33;
  const labels =
    note(map(g.vf + 900, 170), 'podkroví') +
    note(map(middle, (mainTop(g, middle) + g.refZ + (middle - g.vf) * g.tanDormer) / 2), 'bočnice') +
    note(map(1500, -125), 'strop') +
    note([w - 16, h - 12], 'rozměry se nastavují u vikýře, tady jsou vzorové', 'end');
  const floor = map(450, 0);
  const body =
    c.env.map((e) => layerShape(ink, e, map, { env: true })).join('') +
    `<path class="gl" d="M${f1(floor[0])} ${f1(floor[1])}H${f1(map(v1, 0)[0])}"/>` +
    side +
    window(c.fill, map) +
    typeOutline(c.own, map) +
    c.front.map((e) => layerShape(ink, e, map, { k: 'front' })).join('') +
    c.roof.map((e) => layerShape(ink, e, map, { k: 'roof' })).join('') +
    ends;
  return picture(w, h, ink.defs() + body + height + labels, {
    ...{ label: 'Vikýř – podélný řez', cls: 'lp mp' },
  });
}
