// Typ patky v náhledech (docs/maketa-zaklady.md, E4): řez se sloupkem na patním plechu, půdorys a 3D. Patku počítá
// jádro (type-cut/footing-pad.ts), sloupek a kotvení jsou jen okolí.
import {
  footingTypeSolids,
  padMain,
  padSample,
  padTypeCut,
  vec,
  type FootingProfile,
  type PadSample,
  type PadSize,
  type TypeCut,
  type TypeCutPart,
  type Vec2,
} from '@bim-light/core';
import { dim, f1, mm, path } from '../field-picture/drawing.ts';
import { renderSolids } from '../field-picture/render-solids.ts';
import { box as solidBox, extrude, tapered, type P2 } from '../field-picture/solids.ts';
import { Ink, layerShape, typeOutline } from '../layer-picture/layer-shape.ts';
import { note, wave } from '../layer-picture/notes.ts';
import type { StageSize, Turn } from '../type-editor/shell/types.ts';
import { picture, rect, uid, type Mapper } from '../window-picture/base.ts';
import {
  PAD_HEIGHT,
  PAD_LENGTH,
  PAD_STEP,
  PAD_TAPER,
  PAD_TOP_LENGTH,
  PAD_UPRIGHT,
  PAD_WIDTH,
  underKey,
  type FootingPicture,
} from './keys.ts';

/** Sloupek nad patkou, patní plech, trn a zemina kolem (mm). */
const POST = { half: 70, foot: 60, top: 340 } as const;
const PLATE = { half: 85, top: 150 } as const;
const PIN = { half: 12, depth: 200 } as const;
const SOIL = { side: 270, below: 120 } as const;

const mainOf = (s: PadSample) => s.type.parts.findIndex((p) => p === padMain(s.type));

interface Box {
  readonly x: P2;
  readonly y: P2;
}

const boxOf = (p: TypeCutPart): Box => {
  const pts = p.shapes.flatMap((s) => s.outer);
  const [xs, ys] = [pts.map((q) => q.x), pts.map((q) => q.y)];
  return { x: [Math.min(...xs), Math.max(...xs)], y: [Math.min(...ys), Math.max(...ys)] };
};

const block = (materialId: string, outer: readonly Vec2[], b: Box): TypeCutPart =>
  ({
    ...{ layer: -1, materialId, fn: 'finish', shapes: [{ outer, holes: [] }] },
    band: {
      path: { kind: 'line', start: vec(b.x[0], b.y[0]), end: vec(b.x[1], b.y[0]) },
      ...{ sideA: 0, sideB: b.y[1] - b.y[0], extend: 0 },
    },
  }) as TypeCutPart;

const corners = ({ x, y }: Box): Vec2[] => [
  vec(x[0], y[0]),
  vec(x[1], y[0]),
  vec(x[1], y[1]),
  vec(x[0], y[1]),
];

/** Klíče části: hlavní nese šířku a výšku, podkladní vrstva svůj řádek. */
const keysOf = (s: PadSample, i: number): string =>
  i === mainOf(s) ? `${PAD_WIDTH} ${PAD_LENGTH} ${PAD_HEIGHT}` : underKey(i);

/** Zemina po stranách a pod patkou, sloupek a jeho kotvení. */
function around(ink: Ink, s: PadSample, half: number, map: Mapper): string {
  const [x0, x1, low] = [-half - SOIL.side, half + SOIL.side, -s.height - SOIL.below];
  const soil = [
    ...[vec(x0, 0), vec(-half, 0), vec(-half, -s.height), vec(half, -s.height), vec(half, 0)],
    ...[vec(x1, 0), vec(x1, low), vec(x0, low)],
  ];
  const wood: Box = { x: [-POST.half, POST.half], y: [POST.foot, POST.top] };
  const [a, b] = [map(-PLATE.half, PLATE.top), map(PLATE.half, POST.foot)];
  return (
    layerShape(ink, block(s.around.soil, soil, { x: [x0, x1], y: [low, 0] }), map, { env: true }) +
    layerShape(ink, block(s.around.wood, corners(wood), wood), map, { env: true }) +
    `<g data-d="anch"><path class="en0" d="M${f1(a[0])} ${f1(a[1])}V${f1(b[1])}H${f1(b[0])}V${f1(a[1])}"/>` +
    `${rect('en', map(-PIN.half, POST.foot), map(PIN.half, 0))}</g>` +
    wave(map(-POST.half - 20, POST.top - 2), map(POST.half + 20, POST.top - 2))
  );
}

/** Kóty: šířka dole, výška hlavní části a podkladních vrstev vlevo, stupeň při najetí. */
function dims(s: PadSample, cut: TypeCut, half: number, map: Mapper): string {
  const at = (x: number, y: number, dx: number, dy: number): P2 => {
    const p = map(x, y);
    return [p[0] + dx, p[1] + dy];
  };
  const main = cut.own.find((p) => p.layer === mainOf(s));
  const part = padMain(s.type);
  if (!main || !part) return '';
  const b = boxOf(main);
  const size = s.strips[0]?.pad?.sizes[part.id];
  const step = size && part.profile !== 'rect' ? size.topWidth / 2 : 0;
  // Zkosená patka: uvnitř celkové výšky svislá část a zkosení.
  const slope = part.profile === 'taper' ? Math.min(part.taperHeight ?? 0, b.y[1] - b.y[0]) : 0;
  const mid = b.y[1] - slope;
  const own = (a: number, c: number, k: string) =>
    c - a > 0.5 ? dim(at(-half, a, -36, 0), at(-half, c, -36, 0), mm(c - a), { k, side: -9 }) : '';
  return (
    dim(at(b.x[0], -s.height, 0, 26), at(b.x[1], -s.height, 0, 26), mm(b.x[1] - b.x[0]), {
      k: PAD_WIDTH,
      side: 9,
    }) +
    cut.own
      .map((p) => {
        const { y } = boxOf(p);
        const k = p === main ? PAD_HEIGHT : underKey(p.layer ?? 0);
        const d = slope && p === main ? -62 : -36;
        return dim(at(-half, y[0], d, 0), at(-half, y[1], d, 0), mm(y[1] - y[0]), { k, side: -9 });
      })
      .join('') +
    (slope ? own(b.y[0], mid, PAD_UPRIGHT) + own(mid, b.y[1], PAD_TAPER) : '') +
    (step
      ? dim(at(-step, 0, 0, 14), at(step, 0, 0, 14), mm(2 * step), { k: PAD_STEP, side: 9, opt: true })
      : '')
  );
}

export function padSection({ m, t }: FootingPicture, z: StageSize): string {
  const s = padSample(m, t);
  const cut = padTypeCut(s);
  const half = Math.max(0, ...cut.own.map((p) => boxOf(p).x[1]));
  const k = Math.min((z.h - 90) / (s.height + 450), (z.w - 260) / (2 * half + 600));
  const map: Mapper = (x, y) => [z.w / 2 + x * k, 40 + 330 * k - y * k];
  const ink = new Ink(m, uid());
  ink.of(cut);
  const body =
    around(ink, s, half, map) +
    typeOutline(cut.own, map) +
    cut.own.map((p) => layerShape(ink, p, map, { k: keysOf(s, p.layer ?? 0) })).join('') +
    `<g data-d="anch">${rect('en', map(-PIN.half, 0), map(PIN.half, -PIN.depth))}</g>` +
    dims(s, cut, half, map) +
    note(map(half + 50, -s.height), 'základová spára', 'start') +
    note(map(100, 230), 'sloupek – vlastní prvek', 'start');
  return picture(z.w, z.h, ink.defs() + body, { label: 'Řez patkou', cls: 'lp mp ft' });
}

/** Horní stupeň, u zkosené patky horní plocha s nárožími a kótou délky při najetí. */
function topOf(profile: FootingProfile, s: PadSize, map: Mapper): string {
  if (profile === 'rect') return '';
  const [w, l] = [s.topWidth / 2, s.topLength / 2];
  const top = rect('ll', map(-w, l), map(w, -l), PAD_STEP);
  if (profile === 'step') return top;
  const edges = [1, -1].flatMap((x) =>
    [1, -1].map((y) => path([map((x * s.width) / 2, (y * s.length) / 2), map(x * w, y * l)])),
  );
  return (
    `${top}<path class="ll" data-d="${PAD_STEP} ${PAD_TOP_LENGTH}" d="${edges.join('')}"/>` +
    dim(map(-w, -l), map(-w, l), mm(s.topLength), { k: PAD_TOP_LENGTH, side: -9, opt: true })
  );
}

export function padPlan({ m, t }: FootingPicture, z: StageSize): string {
  const s = padSample(m, t);
  const pad = s.strips[0]?.pad;
  const main = padMain(s.type);
  const size = pad && main && pad.sizes[main.id];
  if (!size) return picture(z.w, z.h, '', { label: 'Patka v půdorysu', cls: 'lp mp ft' });
  const all = Object.values(pad.sizes);
  const [w, l] = [Math.max(...all.map((x) => x.width)) / 2, Math.max(...all.map((x) => x.length)) / 2];
  const k = Math.min((z.w - 160) / (2 * w + 300), (z.h - 110) / (2 * l + 300));
  const map: Mapper = (x, y) => [z.w / 2 + x * k, z.h / 2 - 8 - y * k];
  const sheet = (cls: string, hw: number, hl: number, d?: string) => rect(cls, map(-hw, hl), map(hw, -hl), d);
  const under = s.type.parts.flatMap((p, i) => {
    const x = pad.sizes[p.id];
    return p === main || !x ? [] : [sheet('m', x.width / 2, x.length / 2, underKey(i))];
  });
  const [hw, hl] = [size.width / 2, size.length / 2];
  const [a, b, c, d] = [map(-w - 70, 0), map(w + 70, 0), map(0, l + 70), map(0, -l - 70)];
  const [p, q, r] = [map(-hw, -l), map(hw, -l), map(-w, hl)];
  const body =
    under.join('') +
    sheet('m sa', hw, hl, `${PAD_WIDTH} ${PAD_LENGTH}`) +
    topOf(main.profile, size, map) +
    sheet('en', POST.half, POST.half) +
    `<g data-d="ax"><path class="sy ft-ax" d="${path([a, b])}${path([c, d])}"/></g>` +
    dim([p[0], p[1] + 26], [q[0], q[1] + 26], mm(size.width), { k: PAD_WIDTH, side: 9 }) +
    dim([r[0] - 26, map(0, -hl)[1]], [r[0] - 26, r[1]], mm(size.length), { k: PAD_LENGTH, side: -9 });
  return picture(z.w, z.h, body, { label: 'Patka v půdorysu', cls: 'lp mp ft' });
}

export function padSolid(
  { m, t }: FootingPicture,
  { w, h }: StageSize,
  turn: Turn = { az: 0, el: 0 },
): string {
  const s = padSample(m, t);
  const plane = { o: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0] } as const;
  const own = footingTypeSolids(s).map((b) => {
    const ring = (list: typeof b.outline) => list.map((p): P2 => [p.x, p.y]);
    const tone = b.layer === mainOf(s) ? 'a' : 'b';
    const o = { k: keysOf(s, b.layer), bias: b.z1 };
    return b.top
      ? tapered(ring(b.outline), ring(b.top), [b.z0, b.z1], tone, o)
      : extrude(plane, ring(b.outline), [b.z0, b.z1], tone, o);
  });
  const { half, foot } = POST;
  const post = solidBox([-half, half], [-half, half], [foot, 700], 'w', { bias: 300 });
  const view = { az: -55 + turn.az, el: Math.max(-10, Math.min(85, 24 + turn.el)) };
  return renderSolids([...own, post], {
    ...{ ...view, w, h, step: 130, pad: [30, 60, 30, 60] },
    label: 'Patka ve 3D',
  });
}
