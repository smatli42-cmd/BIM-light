// Okap a štít střechy v náhledu typu (maketa ostatních prvků 2.3, strecha.mjs eave a verge): vrstvy, krokve
// v přesahu, podbití, čelní prkno a žlab z řezu výkresu, zeď šedě. Délka přesahu je vzorová (nastavuje ji hrana).
import {
  roofEaveCut,
  roofVergeCut,
  type Model,
  type RoofEdgeCut,
  type RoofType,
  type TypeCutPart,
} from '@bim-light/core';
import { dim, f1, line, mm, type DimOptions } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import type { StageSize } from '../type-editor/shell/types.ts';
import { picture, uid, type Mapper } from '../window-picture/base.ts';
import { Ink, layerShape, typeOutline } from './layer-shape.ts';
import { breakEdge, note } from './notes.ts';
import { keyOf } from './rows.ts';

type Edge = 'eave' | 'gable';

const PART_KEYS: Record<Edge, Partial<Record<string, string>>> = {
  eave: { rafter: 'raf', soffit: 'sof', fascia: 'fas fash', gutter: 'gut guts' },
  gable: { rafter: 'raf rw', soffit: 'sofg', fascia: 'fas fash', gutter: 'gut guts' },
};

function keysOf(p: TypeCutPart, n: number, edge: Edge): string {
  if (p.part) return PART_KEYS[edge][p.part] ?? '';
  return p.layer === null ? '' : keyOf(p.layer, n);
}

interface Box {
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
}

/** Rozsah dílů (mm). */
function boxOf(parts: readonly TypeCutPart[]): Box | null {
  const pts = parts.flatMap((p) => p.shapes.flatMap((s) => s.outer));
  if (!pts.length) return null;
  const [xs, ys] = [pts.map((p) => p.x), pts.map((p) => p.y)];
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}

const named = (c: RoofEdgeCut, part: string) => boxOf(c.own.filter((p) => p.part === part));

/** Díly řezu: okolí, obrys typu a vrstvy s klíči. */
function drawn(ink: Ink, c: RoofEdgeCut, map: Mapper, n: number, edge: Edge): string {
  return (
    c.env.map((p) => layerShape(ink, p, map, { env: true })).join('') +
    typeOutline(c.own, map) +
    c.own.map((p) => layerShape(ink, p, map, { k: keysOf(p, n, edge) })).join('')
  );
}

/** Hranice přesahu: čerchovaně, při poli „Hranice“ oranžově. */
function limit(x: number, y0: number, y1: number): string {
  const [a, b]: [P2, P2] = [
    [x, y0],
    [x, y1],
  ];
  return line('ax', a, b) + line('hx', a, b, 'off');
}

/** Svislá kóta s vynášecími čarami doprava. */
const tall = (x: number, a: number, b: number, to: number, label: string, o: DimOptions): string =>
  dim([x, a], [x, b], label, {
    side: -10,
    ext: [
      [
        [x - 8, a],
        [to, a],
      ],
      [
        [x - 8, b],
        [to, b],
      ],
    ],
    ...o,
  });

const wide = (a: P2, b: P2, up: number, label: string, o: DimOptions): string =>
  dim(a, b, label, {
    ext: [
      [
        [a[0], up],
        [a[0], a[1] + 4],
      ],
    ],
    ...o,
  });

function eaveDims(c: RoofEdgeCut, type: RoofType, map: Mapper): string {
  const [f, g, s] = [named(c, 'fascia'), named(c, 'gutter'), named(c, 'soffit')];
  const low = Math.min(-c.overhang * c.rise, f?.y0 ?? 0, s?.y0 ?? 0) - 130;
  const y = map(0, low)[1];
  const out = [
    wide([map(-c.overhang, 0)[0], y], [map(0, 0)[0], y], map(0, low + 80)[1], mm(c.overhang), {
      k: 'ov',
      side: 10,
      result: true,
    }),
  ];
  if (f) {
    const x = map((g?.x0 ?? f.x0) - 40, 0)[0];
    out.push(
      tall(x, map(0, f.y0)[1], map(0, f.y1)[1], map(f.x0, 0)[0], mm(f.y1 - f.y0), {
        k: type.overhang?.eave?.placement === 'hollow' ? 'sofh' : 'fas fash',
      }),
    );
  }
  if (g) {
    const yg = map(0, g.y1 + 70)[1];
    out.push(
      dim([map(g.x0, 0)[0], yg], [map(g.x1, 0)[0], yg], String(type.edgeProfiles?.gutter?.size ?? ''), {
        k: 'gut guts',
        opt: true,
      }),
    );
  }
  if (s) {
    const x = map(-c.overhang * 0.4, 0)[0];
    const t = type.overhang?.eave;
    const [ya, yb] =
      t && t.placement !== 'parallel'
        ? [s.y0, s.y1]
        : [-c.overhang * 0.4 * c.rise - (t?.thickness ?? 0), -c.overhang * 0.4 * c.rise];
    out.push(
      dim([x, map(0, ya)[1]], [x, map(0, yb)[1]], mm(t?.thickness ?? 0), {
        k: 'sof',
        opt: true,
        at: [x + 14, map(0, ya)[1] + 13],
      }),
    );
  }
  return out.join('');
}

/** Okap: svislý řez podél krokve. */
export function eavePicture(m: Model, type: RoofType, { w, h }: StageSize): string {
  const ink = new Ink(m, uid());
  const layers = m.compositions[type.compositionId]?.layers ?? [];
  const T = layers.reduce((s, l) => s + l.thickness, 0);
  const big = w > 800;
  const inside = big ? 900 : 700;
  const below = 640;
  const c = ink.of(roofEaveCut(m, type, inside, below));
  const C = Math.cos(Math.atan(c.rise));
  const core = layers.findIndex((l) => l.function === 'core');
  const up = layers.slice(Math.max(0, core)).reduce((s, l) => s + l.thickness, 0);
  const zr = inside * c.rise + up / C;
  const left = -c.overhang - 260;
  const s = Math.min((w - 70) / (inside - left), (h - 74) / (zr + below));
  const ox = (w - (inside - left) * s) / 2 - left * s;
  const oy = (h - (zr + below) * s) / 2 + zr * s - 4;
  const map: Mapper = (x, y) => [ox + x * s, oy - y * s];
  const env = boxOf(c.env);
  const xr = map(inside, 0)[0];
  const [yt, yb] = [map(0, zr)[1] - 14, map(0, inside * c.rise - (T - up) / C)[1] + 12];
  const yw = map(0, -below)[1];
  const top = map(0, (up + 60) / C)[1];
  const body =
    drawn(ink, c, map, layers.length, 'eave') +
    limit(map(type.overhang?.offset ?? 0, 0)[0], top, map(0, -70)[1]) +
    breakEdge([xr, yt], [xr, yb], [60, 0]) +
    (env ? breakEdge([map(env.x0 - 14, 0)[0], yw], [map(env.x1 + 14, 0)[0], yw], [0, 9]) : '');
  const xo = map(type.overhang?.offset ?? 0, 0)[0];
  const notes =
    eaveDims(c, type, map) +
    offsetDim(type, map, top + 10) +
    `<g class="d" data-d="off"><text x="${f1(xo - 8)}" y="${f1(top - 4)}" text-anchor="end">hranice přesahu</text></g>` +
    note(map(230, -below + 40), 'stěna') +
    note([xr - 12, map(0, inside * c.rise - 260)[1]], 'místnost', 'end');
  return picture(w, h, ink.defs() + body + notes, { label: 'Okap – svislý řez podél krokve', cls: 'lp' });
}

/** Posun hranice přesahu od líce zdi (kóta jen při nenulovém). */
function offsetDim(type: RoofType, map: Mapper, y: number): string {
  const v = type.overhang?.offset ?? 0;
  if (!v) return '';
  return dim([map(Math.min(0, v), 0)[0], y], [map(Math.max(0, v), 0)[0], y], mm(Math.abs(v)), { k: 'off' });
}

/** Štít: řez napříč krokvemi přes štítovou zeď. */
export function vergePicture(m: Model, type: RoofType, { w, h }: StageSize): string {
  const ink = new Ink(m, uid());
  const layers = m.compositions[type.compositionId]?.layers ?? [];
  const big = w > 800;
  const inside = big ? 1250 : 980;
  const below = 330;
  const c = ink.of(roofVergeCut(m, type, inside, below));
  const box = boxOf(c.own) ?? { x0: 0, x1: 1, y0: 0, y1: 1 };
  const s = Math.min((w - 110) / (inside + c.overhang + 60), (h - 150) / (box.y1 + below), big ? 0.7 : 0.5);
  const ox = (w - (inside + c.overhang) * s) / 2 + c.overhang * s + 10;
  const oy = (h - (box.y1 + below) * s) / 2 + box.y1 * s + 14;
  const map: Mapper = (x, y) => [ox + x * s, oy - y * s];
  const [xr, y0] = map(inside, box.y1);
  const env = boxOf(c.env);
  const yw = map(0, -below)[1];
  const xo = map(type.overhang?.offset ?? 0, 0)[0];
  const body =
    drawn(ink, c, map, layers.length, 'gable') +
    limit(xo, y0 - 22, map(0, -70)[1]) +
    breakEdge([xr, y0 - 10], [xr, map(0, Math.min(box.y0, 0))[1] + 10], [60, 0]) +
    (env ? breakEdge([map(env.x0 - 14, 0)[0], yw], [map(env.x1 + 14, 0)[0], yw], [0, 9]) : '');
  const r = named(c, 'rafter');
  const f = named(c, 'soffit');
  const xl = map(-c.overhang, 0)[0];
  const yk = map(0, 0)[1];
  const yd = yk + 30 * s + 24;
  const notes =
    wide([xl, y0 - 30], [map(0, 0)[0], y0 - 30], y0 - 12, mm(c.overhang), {
      k: 'ov',
      side: -9,
      result: true,
    }) +
    (r
      ? wide([map(r.x0, 0)[0], yd], [map(r.x1, 0)[0], yd], yk + 22 * s, mm(r.x1 - r.x0), {
          k: 'rw',
          side: 11,
        })
      : '') +
    (f
      ? dim([map(-60, 0)[0], map(0, f.y0)[1]], [map(-60, 0)[0], map(0, f.y1)[1]], mm(f.y1 - f.y0), {
          k: 'sofg',
          opt: true,
          at: [map(-60, 0)[0] + 2, map(0, f.y0)[1] + 13],
        })
      : '') +
    (r ? note(map(-c.overhang / 2 + (r.x1 - r.x0) / 2, (r.y0 + r.y1) / 2), 'dutina') : '') +
    note([xo + 8, y0 - 30], 'hranice přesahu', 'start') +
    note(map(230, -below + 40), 'štítová stěna') +
    note([xr - 12, map(0, Math.min(box.y0, 0))[1] + 18], 'místnost', 'end');
  return picture(w, h, ink.defs() + body + notes, { label: 'Štít – řez napříč krokvemi', cls: 'lp' });
}
