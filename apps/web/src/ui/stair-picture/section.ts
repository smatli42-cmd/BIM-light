// Řez ramenem schodiště (docs/maketa-editor-typu-ostatni.md 2.6): sedm stupňů mezi podlahami, díly z generátoru
// výkresu, uložení nosného dílu, výška a šířka stupně a tloušťka nosného dílu.
import { isBearing, stairSample, stairTypeCut, type StairSample } from '@bim-light/core';
import { comma1 } from '../beam-picture/index.ts';
import { mm } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import { Ink } from '../layer-picture/layer-shape.ts';
import { note, wave } from '../layer-picture/notes.ts';
import type { StageSize } from '../type-editor/shell/types.ts';
import { picture, uid, type Mapper } from '../window-picture/base.ts';
import { firstPart, type StairPicture } from './keys.ts';
import { AROUND, cutBody, dimOn, endMarks, floorAt } from './shapes.ts';
import { spiralSection } from './spiral.ts';

const RISERS = 7;

interface Frame {
  readonly map: Mapper;
  readonly B: number;
  readonly H: number;
  /** Poslední hrana (x) a hotová podlaha nahoře (y). */
  readonly end: number;
  readonly top: number;
}

function frame({ g, floors }: StairSample, { w, h }: StageSize): Frame {
  const { tread: B, riser: H } = g.steps;
  const [end, top] = [(RISERS - 1) * B, RISERS * H];
  const { before, head, slab } = AROUND;
  const low = floors.foot + slab;
  const [wide, tall] = [end + before + head, top + low];
  const s = Math.min((w - 96) / wide, (h - 92) / (tall + 50));
  const ox = (w - wide * s) / 2 + before * s;
  const oy = (h - tall * s) / 2 + top * s;
  return { map: (x, y) => [ox + x * s, oy - y * s], B, H, end, top };
}

/** Podlahy, přerušení desek a popisky. */
function around({ floors }: StairSample, { map, end, top }: Frame): string {
  const { before, after, head, slab } = AROUND;
  const cut = (x: number, y0: number, y1: number) => wave(map(x, y0), map(x, y1));
  const low = -floors.foot - slab;
  const up = (p: P2, dy: number): P2 => [p[0], p[1] + dy];
  return (
    floorAt(map, [-before, 0], 0, floors.foot) +
    floorAt(map, [end, end + head], top, floors.head) +
    cut(-before, 24, low - 20) +
    cut(after, -floors.foot + 20, low - 20) +
    cut(end + head, top + 24, top - floors.head - slab - 20) +
    note(up(map(-before + 10, 0), -11), 'nástup', 'start') +
    note(up(map(end + head - 10, top), -11), 'výstup', 'end')
  );
}

/** Kóta tloušťky desky nebo výšky schodnice kolmo k rameni. */
function thickness({ parts }: StairSample, { map, B, H }: Frame): string {
  const C = Math.hypot(B, H);
  const body = firstPart(parts, 'body');
  const stringer = firstPart(parts, 'stringer');
  const T = firstPart(parts, 'tread')?.p.thickness ?? 0;
  const x = 4.4 * B;
  const across = (y: number, t: number, k: string) => {
    const a = map(x, y);
    const b = map(x - (H / C) * t, y + (B / C) * t);
    return dimOn(a, b, comma1(t), { k, at: [a[0] + 16, a[1] + 6] });
  };
  if (body) {
    const t = body.p.thickness;
    if (body.p.bottom === 'horizontal') return '';
    if (body.p.bottom === 'parallel') return across((x / B) * H - T - (t * C) / B, t, `body ${body.k}`);
    // Zubatý spodek: tloušťka svisle pod nášlapem.
    const xm = 3.6 * B;
    const y = 4 * H - T;
    const at = map(xm, y - t);
    return dimOn(at, map(xm, y), comma1(t), { k: `body ${body.k}`, at: [at[0] + 16, at[1] + 8] });
  }
  if (!stringer) return '';
  const { depth, position, above } = stringer.p;
  const upper = position === 'side' ? (x / B) * H + H + above : (x / B) * H - T;
  return across(upper - (depth * C) / B, depth, 'sh');
}

/** Šířka a výška stupně, skladba podlahy u uložení. */
function dims(sample: StairSample, f: Frame): string {
  const { map, B, H, end, top } = f;
  const { floors, parts } = sample;
  const nose = firstPart(parts, 'tread')?.p.nosing ?? 0;
  const go = (x: number): P2 => {
    const p = map(x, 4 * H);
    return [p[0], p[1] - 16];
  };
  const rise = (y: number): P2 => {
    const p = map(B - nose, y);
    return [p[0] - 14, p[1]];
  };
  const floor = (x: number, y: number, depth: number, k: string, out: number) => {
    const [a, b] = [map(x, y - depth), map(x, y)];
    return depth > 0
      ? dimOn(a, b, mm(depth), { k, opt: true, result: true, at: [a[0] + out, (a[1] + b[1]) / 2] })
      : '';
  };
  return (
    dimOn(go(3 * B - nose), go(4 * B - nose), mm(B), { k: 'go', side: -9 }) +
    dimOn(rise(H), rise(2 * H), comma1(H), {
      k: 'rise',
      side: -10,
      ext: [[[rise(2 * H)[0] - 4, rise(2 * H)[1]], map(B - nose, 2 * H)]],
    }) +
    thickness(sample, f) +
    floor(-40, 0, floors.foot, 'foot', -18) +
    floor(end + 60, top, floors.head, 'head', 18)
  );
}

export function sectionPicture(p: StairPicture, z: StageSize): string {
  const spiral = spiralSection(p, z);
  if (spiral) return spiral;
  const sample = stairSample(p.m, p.t, RISERS, p.floors);
  const f = frame(sample, z);
  const ink = new Ink(p.m, uid());
  const cut = ink.of(stairTypeCut(sample, [-AROUND.before, f.end + AROUND.head]));
  const bearing = sample.parts.flatMap((x, i) => (isBearing(x) ? [i] : []));
  const body =
    cutBody(ink, cut, sample.parts, f.map) +
    around(sample, f) +
    endMarks(cut, bearing, f.map) +
    under(sample, f) +
    dims(sample, f);
  return picture(z.w, z.h, ink.defs() + body, { label: 'Rameno schodiště – podélný řez', cls: 'lp mp' });
}

/** Spodní líc tělesa: zvýrazní se u volby Spodek. */
function under({ parts }: StairSample, { map, B, H, end }: Frame): string {
  const body = firstPart(parts, 'body');
  if (!body) return '';
  const { bottom, thickness: t } = body.p;
  const T = firstPart(parts, 'tread')?.p.thickness ?? 0;
  const [a, b] = [map(0, 0), map(end, 0)];
  if (bottom === 'horizontal') return `<path class="he" data-d="under" d="M${a[0]} ${a[1]}H${b[0]}"/>`;
  const drop = T + (t * Math.hypot(B, H)) / B;
  const [p, q] = [map(B, H - drop), map(end - B / 2, (end / B - 0.5) * H - drop)];
  return `<path class="he" data-d="under" d="M${p[0]} ${p[1]}L${q[0]} ${q[1]}"/>`;
}
