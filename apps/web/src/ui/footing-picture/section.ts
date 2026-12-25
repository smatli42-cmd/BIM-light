// Příčný řez základovým pasem (docs/maketa-zaklady.md, E1 a E3): části z jádra, kolem šedě stěna, deska, štěrk
// a výkop v zemině; kóty šířek a výšek, horní líc, základová spára a osa.
import {
  FOOTING_SAMPLE,
  footingSample,
  footingTypeCut,
  vec,
  widthOf,
  type FootingSample,
  type FootingType,
  type FootingWidth,
  type TypeCut,
  type TypeCutPart,
  type Vec2,
} from '@bim-light/core';
import { f1, line, mm } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import { Ink, layerShape, typeOutline } from '../layer-picture/layer-shape.ts';
import { note, wave } from '../layer-picture/notes.ts';
import { dimOn } from '../stair-picture/shapes.ts';
import type { StageSize } from '../type-editor/shell/types.ts';
import { picture, rect, uid, type Mapper } from '../window-picture/base.ts';
import { coverShapes, earthShape, type CoverSlope } from './extras.ts';
import {
  fixedKey,
  leftKey,
  overKey,
  partKey,
  rightKey,
  stepKey,
  taperKey,
  uprightKey,
  widthKey,
  type FootingPicture,
} from './keys.ts';

const HALF = FOOTING_SAMPLE.host / 2;
/** Okolí: tloušťka desky a štěrku, zemina vedle pasu a pod ním, stěna nad deskou (mm). */
const AROUND = { slab: 150, gravel: 150, side: 340, below: 130, wall: 130 } as const;

interface Frame {
  readonly map: Mapper;
  /** Krajní body pasu (x) a jeho výška. */
  readonly left: number;
  readonly right: number;
  readonly H: number;
}

const xs = (p: TypeCutPart | undefined): P2 => {
  const all = p?.shapes.flatMap((s) => s.outer.map((q) => q.x)) ?? [0];
  return [Math.min(...all), Math.max(...all)];
};
const ys = (p: TypeCutPart): P2 => {
  const all = p.shapes.flatMap((s) => s.outer.map((q) => q.y));
  return [Math.min(...all), Math.max(...all)];
};

function frame(cut: TypeCut, t: FootingType, H: number, { w, h }: StageSize): Frame {
  const cover = (t.cover ?? []).reduce((sum, l) => sum + l.thickness, 0);
  const left = Math.min(-HALF - cover, ...cut.own.map((p) => xs(p)[0]));
  const right = Math.max(HALF, ...cut.own.map((p) => xs(p)[1]));
  const wide = right - left + 2 * AROUND.side;
  const above = AROUND.slab + AROUND.wall;
  const s = Math.min((h - 96) / (H + above + AROUND.below + 10), (w - 250) / wide);
  const x0 = w / 2 - 20 - ((left + right) / 2) * s;
  const y0 = 40 + above * s;
  return { map: (x, z) => [x0 + x * s, y0 - z * s], left, right, H };
}

const box = ([x0, x1]: P2, [y0, y1]: P2): Vec2[] => [vec(x0, y0), vec(x1, y0), vec(x1, y1), vec(x0, y1)];

/** Zdivo, deska, štěrk a zemina s výkopem; prázdno ve výkopu je papír. */
function around(ink: Ink, s: FootingSample, cut: TypeCut, f: Frame): string {
  const { slab, gravel, side, below, wall } = AROUND;
  const [x0, x1] = [f.left - side, f.right + side];
  const under = s.type.top !== 'host';
  // Štěrk začíná u líce horní části.
  const inner = Math.max(HALF, xs(cut.own[0])[1]);
  const grey = (materialId: string, outer: Vec2[], x: P2, y: P2) =>
    layerShape(
      ink,
      {
        ...{ layer: -1, materialId, fn: 'finish', shapes: [{ outer, holes: [] }] },
        band: {
          path: { kind: 'line', start: vec(x[0], y[0]), end: vec(x[1], y[0]) },
          sideA: 0,
          sideB: y[1] - y[0],
          extend: 0,
        },
      } as TypeCutPart,
      f.map,
      { env: true },
    );
  const block = (id: string, x: P2, y: P2) => grey(id, box(x, y), x, y);
  const low = -f.H - below;
  const soil = [
    ...[vec(x0, 0), vec(f.left, 0), vec(f.left, -f.H), vec(f.right, -f.H), vec(f.right, -gravel)],
    ...[vec(x1, -gravel), vec(x1, low), vec(x0, low)],
  ];
  return (
    grey(s.around.soil, soil, [x0, x1], [low, 0]) +
    rect('pap', f.map(f.left, 0), f.map(f.right, -f.H)) +
    block(s.around.gravel, [inner, x1], [-gravel, 0]) +
    block(s.around.slab, [under ? -HALF : HALF, x1], [0, slab]) +
    block(s.around.wall, [-HALF, HALF], [under ? slab : 0, slab + wall]) +
    wave(f.map(-HALF - 20, slab + wall + 4), f.map(HALF + 20, slab + wall + 4)) +
    wave(f.map(x1, slab + 20), f.map(x1, -gravel - 20))
  );
}

/** Spáry tvárnic v části, která jde po modulu. */
function courses(s: FootingSample, p: TypeCutPart, f: Frame): string {
  const module = s.type.parts[p.layer ?? -1]?.module;
  if (!module || s.type.parts[p.layer ?? -1]?.height !== 'rest') return '';
  const [[a, b], [y0, y1]] = [xs(p), ys(p)];
  const n = Math.round((y1 - y0) / module);
  const rows = Array.from({ length: Math.max(0, n - 1) }, (_, i) => y1 - (i + 1) * module);
  const lines = rows.map((y) => line('ll', f.map(a, y), f.map(b, y))).join('');
  return `<g data-d="${partKey(p.layer ?? 0)} mod">${lines}</g>`;
}

/** Šířky širší části pod pasem: přesah, nosná vrstva, přesah a celek; pevná šířka jen celek. */
function baseWidths(i: number, width: FootingWidth, [a, b]: P2, f: Frame, centered: boolean): string {
  const at = (x: number, d: number): P2 => {
    const p = f.map(x, -f.H);
    return [p[0], p[1] + d];
  };
  const [w, o] = [widthKey(i), overKey(i)];
  const total = (d: number, k: string, result: boolean) =>
    dimOn(at(a, d), at(b, d), mm(b - a), { k, side: 9, result });
  if ('fixed' in width) return total(24, `${w} ${fixedKey(w)}`, false);
  // Na osu u líce a nejmenší šířku přesahy nesedí – kótuje se jen výsledná šířka.
  const exact = centered && Math.abs(b - a - FOOTING_SAMPLE.host - width.left - width.right) < 1;
  if (!exact || width.left <= 0 || width.right <= 0) return total(24, w, true);
  const over = (x0: number, x1: number, v: number, k: string) =>
    dimOn(at(x0, 24), at(x1, 24), mm(v), { k: `${o} ${w} ${k}`, side: 9 });
  return (
    over(a, -HALF, width.left, leftKey(o)) +
    dimOn(at(-HALF, 24), at(HALF, 24), mm(FOOTING_SAMPLE.host), { k: w, side: 9, result: true }) +
    over(HALF, b, width.right, rightKey(o)) +
    total(50, w, true)
  );
}

/** Zkosená část: uvnitř celkové výšky svislá část a zkosení. */
function taperHeights(i: number, slope: number, [y0, y1]: P2, at: (y: number) => P2, rest: boolean): string {
  const mid = Math.max(y0, y1 - slope);
  const own = (a: number, b: number, k: string, result = false) =>
    b - a > 0.5 ? dimOn(at(a), at(b), mm(b - a), { k, side: -9, result }) : '';
  return own(y0, mid, uprightKey(i), rest) + own(mid, y1, taperKey(i));
}

function dims(s: FootingSample, cut: TypeCut, f: Frame): string {
  const { type } = s;
  const heights = cut.own.map((p) => {
    const i = p.layer ?? 0;
    const part = type.parts[i];
    const [y0, y1] = ys(p);
    const at = (y: number, d = part?.profile === 'taper' ? 66 : 40): P2 => {
      const q = f.map(f.left, y);
      return [q[0] - d, q[1]];
    };
    const rest = part?.height === 'rest';
    const n = rest && part.module ? Math.round((y1 - y0) / part.module) : 0;
    const label = n ? `${n} × ${mm(part?.module ?? 0)}` : mm(y1 - y0);
    const whole = dimOn(at(y0), at(y1), label, {
      k: `${partKey(i)}${n ? ' mod' : ''}`,
      side: -9,
      result: rest && !n,
    });
    const own = (y: number) => at(y, 40);
    return whole + (part?.taperHeight ? taperHeights(i, part.taperHeight, [y0, y1], own, rest) : '');
  });
  const base = cut.own.at(-1);
  const i = base?.layer ?? 0;
  const part = type.parts[i];
  // Horní užší části a stupeň mají kótu jen při najetí na své pole.
  const upper = cut.own.flatMap((p) => {
    const at = type.parts[p.layer ?? -1];
    if (!at) return [];
    const [y0, y1] = ys(p);
    const wide = (y: number, w: number, k: string) => {
      const mid = (xs(p)[0] + xs(p)[1]) / 2;
      return dimOn(f.map(mid - w / 2, y), f.map(mid + w / 2, y), mm(w), { k, side: -9, opt: true });
    };
    const list =
      p === base
        ? []
        : [wide((y0 + y1) / 2, xs(p)[1] - xs(p)[0], `${widthKey(p.layer ?? 0)} ${overKey(p.layer ?? 0)}`)];
    if (at.profile !== 'rect' && at.topWidth)
      list.push(
        wide(
          at.profile === 'step' ? y1 - (y1 - y0) / 4 : y1,
          widthOf(at.topWidth, FOOTING_SAMPLE.host),
          stepKey(p.layer ?? 0),
        ),
      );
    return list;
  });
  const widths = base && part ? baseWidths(i, part.width, xs(base), f, type.axis === 'center') : '';
  return heights.join('') + widths + upper.join('');
}

/** Osa pasu: střed nejširší části, nebo líc, ke kterému se drží. */
const axisAt = (s: FootingSample): number => ({ center: 0, outer: -HALF, inner: HALF })[s.type.axis];

/** Zkosený bok nejnižší části na straně izolace. */
function slopeOf(s: FootingSample, base: TypeCutPart): CoverSlope | null {
  const high = s.type.parts[base.layer ?? -1]?.taperHeight;
  if (!high) return null;
  const [z0, z1] = ys(base);
  const top = base.shapes.flatMap((x) => x.outer).filter((p) => z1 - p.y < 0.5);
  return { top: [Math.min(...top.map((p) => p.x)), z1], low: [xs(base)[0], Math.max(z0, z1 - high)] };
}

/** Překrytí v odskoku není v příčném řezu vidět: při najetí na pole malé schéma pasu po délce vpravo nahoře. */
const overlapSketch = (overlap: number, w: number): string => {
  const x = w - 148;
  const d = `M${x} 36H${x + 85}V51H${x + 140}V66H${x + 45}V51H${x}Z`;
  return (
    `<g data-d="over-step"><path class="lo opt" fill="none" d="${d}"/></g>` +
    dimOn([x + 45, 26], [x + 85, 26], mm(overlap), { k: 'over-step', side: -9, opt: true })
  );
};

export function sectionPicture({ m, t }: FootingPicture, z: StageSize): string {
  const s = footingSample(m, t);
  const cut = footingTypeCut(s);
  const f = frame(cut, t, s.height, z);
  const ink = new Ink(m, uid());
  ink.of(cut);
  const x = axisAt(s);
  const [a, b] = [f.map(x, AROUND.slab + AROUND.wall - 10), f.map(x, -f.H - 90)];
  const [t0, t1] = [f.map(f.left - 30, 0), f.map(f.right + AROUND.side + 10, 0)];
  const base = cut.own.at(-1);
  const under = t.top === 'host' ? 0 : AROUND.slab;
  const spara = f.map(f.right + 30, -f.H);
  const body =
    around(ink, s, cut, f) +
    typeOutline(cut.own, f.map) +
    cut.own
      .map(
        (p) =>
          layerShape(ink, p, f.map, { k: `${partKey(p.layer ?? 0)} ${widthKey(p.layer ?? 0)}` }) +
          courses(s, p, f),
      )
      .join('') +
    (base
      ? coverShapes(ink, s, f.map, { face: -HALF, z: [ys(base)[1], under], slope: slopeOf(s, base) })
      : '') +
    earthShape(s, f.map, base ? (xs(base)[0] + xs(base)[1]) / 2 : 0, -f.H) +
    `<g data-d="ax"><path class="sy ft-ax" d="M${f1(a[0])} ${f1(a[1])}V${f1(b[1])}"/></g>` +
    dims(s, cut, f) +
    overlapSketch(t.stepOverlap, z.w) +
    note([t1[0] + 8, t1[1]], 'horní líc', 'start') +
    note([spara[0] + 8, spara[1]], 'základová spára', 'start') +
    `<g data-d="top"><path class="lo opt" d="M${f1(t0[0])} ${f1(t0[1])}H${f1(t1[0])}"/></g>`;
  return picture(z.w, z.h, ink.defs() + body, { label: 'Řez základovým pasem', cls: 'lp mp ft' });
}
