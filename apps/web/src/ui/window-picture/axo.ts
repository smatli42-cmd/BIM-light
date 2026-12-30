// 3D náhled (axonometrie): výsek stěny nebo střechy s otvorem, rám, křídla, sklo, parapet a lemování. Tělesa jsou
// ze společného dílu field-picture/solids.ts. Místní souřadnice: x po stěně, z po výšce (po spádu), d od
// vnějšího líce dovnitř.
import type { WindowType } from '@bim-light/core';
import { rad } from '../field-picture/drawing.ts';
import { orderBoxes, type Box3 } from '../field-picture/box-order.ts';
import { renderSolids, toward } from '../field-picture/render-solids.ts';
import {
  cross,
  dot,
  edgesOf,
  extrude,
  type Face,
  type P2,
  type P3,
  type Plane3,
  type Solid,
  type Tone,
} from '../field-picture/solids.ts';
import { corners } from './base.ts';
import { PREVIEW, type ViewSize } from './elev.ts';
import { boundsOf, isSolid, picParts, sillSide, type PicPanel } from './parts.ts';
import { handleSolids } from './axo-handle.ts';
import { seatOf, SLOPE } from './roof-frame.ts';
import { wallDepths } from './wall-edge.ts';
import { esc } from '../kit/svg-html.ts';

type Span = readonly [number, number];

interface Axo {
  readonly t: WindowType;
  readonly plane: Plane3;
  /** Tloušťka stěny / střechy a líce rámu. */
  readonly total: number;
  readonly frame: Span;
}

const prism = (c: Axo, x: Span, z: Span, d: Span, g: Tone, k?: string): Solid =>
  extrude(c.plane, corners(x[0], z[0], x[1], z[1]), d, g, k ? { k } : {});

/** Kvádr z dvou kusů za sebou (parapet: mezi ostěním a před lícem); spára mezi nimi se nekreslí. */
function board(c: Axo, k: string, z: Span, stem: Span, nose: Span, e: number, atMax: boolean): Solid[] {
  const w = c.t.width;
  const seam = atMax ? stem[1] : stem[0];
  const wide = prism(c, [-e, w + e], z, nose, 'c', k);
  if (stem[1] - stem[0] < 1) return [wide];
  const n = cross(c.plane.u, c.plane.v);
  const inSeam = (p: P3) => Math.abs(dot(p, n) - seam) < 1e-6;
  const hide = (s: Solid, ends: boolean): Solid => ({
    ...s,
    faces: s.faces.map((f) => ({
      ...f,
      lines: edgesOf(f.pts).flatMap(([a, b]): (readonly [P3, P3])[] => {
        if (!inSeam(a) || !inSeam(b) || Math.abs(a[0] - b[0]) < 1) return [[a, b]];
        const at = (q: P3): P3 => [q[0] < w / 2 ? 0 : w, q[1], q[2]];
        return ends ? [[a, at(a)] as const, [at(b), b] as const] : [];
      }),
    })),
  });
  return [hide(prism(c, [0, w], z, stem, 'c', k), false), hide(wide, true)];
}

/** Meze tělesa v osách stěny (x, výška, hloubka). */
function boxOf(c: Axo, s: Solid): Box3 {
  const axes = [c.plane.u, c.plane.v, cross(c.plane.u, c.plane.v)];
  const pts = s.faces.flatMap((f) => f.pts);
  const end = (pick: (...v: number[]) => number) =>
    axes.map((e) => pts.reduce((m, p) => pick(m, dot(p, e)), dot(pts[0] ?? [0, 0, 0], e))) as unknown as P3;
  return { min: end(Math.min), max: end(Math.max) };
}

/** Část mnohoúhelníku vlevo od přímky a → b. */
function leftOf(poly: readonly P2[], a: P2, b: P2): P2[] {
  const side = (p: P2) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  return edgesOf(poly).flatMap(([p, q]) => {
    const [sp, sq] = [side(p), side(q)];
    const out: P2[] = sp >= 0 ? [p] : [];
    if (sp >= 0 !== sq >= 0) {
      const k = sp / (sp - sq);
      out.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]);
    }
    return out;
  });
}

/** Plocha mezi dvěma konvexními obrysy po konvexních kusech (jeden na každou hranu vnitřního). */
function ringPieces(outer: readonly P2[], inner: readonly P2[]): P2[][] {
  const b = boundsOf(inner);
  const c: P2 = [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2];
  return edgesOf(inner)
    .map(([p, q]) => leftOf(leftOf(leftOf(outer, c, p), q, c), q, p))
    .filter((x) => x.length > 2);
}

/** Prstenec mezi dvěma obrysy (rám tvarovaného okna, stěna kolem něj); obrysy jdou proti směru hodin. */
function ringSolid(c: Axo, outer: readonly P2[], inner: readonly P2[], d: Span, g: Tone, k?: string): Solid {
  const faces = (pts: readonly P2[]) => extrude(c.plane, pts, d, g).faces;
  const rims = [0, 1].map((i) => [outer, inner].flatMap((pts) => edgesOf(faces(pts)[i]?.pts ?? [])));
  const caps = ringPieces(outer, inner).flatMap((pts) =>
    faces(pts)
      .slice(0, 2)
      .map((f, i): Face => ({ ...f, lines: rims[i] ?? [] })),
  );
  const turned = faces(inner)
    .slice(2)
    .map((f): Face => ({ pts: [...f.pts].reverse(), n: f.n.map((v) => -v) as unknown as P3 }));
  return { faces: [...caps, ...faces(outer).slice(2), ...turned], g, ...(k ? { k } : {}) };
}

/** Obdélníkový rám ze čtyř kusů; `bottom` = i dole. */
function boxFrame(c: Axo, x: Span, z: Span, w: number, d: Span, k: string, bottom = true): Solid[] {
  const mid: Span = [x[0] + w, x[1] - w];
  const out = [
    prism(c, [x[0], x[0] + w], z, d, 'a', k),
    prism(c, [x[1] - w, x[1]], z, d, 'a', k),
    prism(c, mid, [z[1] - w, z[1]], d, 'a', k),
  ];
  return bottom ? [...out, prism(c, mid, [z[0], z[0] + w], d, 'a', k)] : out;
}

/** Stěna nebo střecha kolem otvoru. */
function around(c: Axo, side: number, below: number, above: number): Solid[] {
  const { t, total } = c;
  const g: Tone = t.roof ? 'c' : 'w';
  const [w, h] = [t.width, t.height];
  const d: Span = [0, total];
  if (t.shape.kind !== 'rect')
    return [ringSolid(c, corners(-side, -below - 1, w + side, h + above), picParts(t).hole, d, g)];
  const all: Span = [-below, h + above];
  const out = [
    prism(c, [-side, 0], all, d, g),
    prism(c, [w, w + side], all, d, g),
    prism(c, [0, w], [h, h + above], d, g),
  ];
  return below > 0 ? [...out, prism(c, [0, w], [-below, 0], d, g)] : out;
}

function panelSolids(c: Axo, q: PicPanel, shaped: boolean): Solid[] {
  const { t, frame } = c;
  const [fd, r] = [t.frame.depth, q.rect];
  const mid = (frame[0] + frame[1]) / 2;
  const pane: Span = [mid - 16, mid + 16];
  const [x, z]: [Span, Span] = [
    [r.x0, r.x1],
    [r.z0, r.z1],
  ];
  if (isSolid(q)) return [prism(c, x, z, [frame[1] - t.door.leaf, frame[1]], 'a', 'leaf color')];
  if (q.panel.fill === 'none') return [];
  const glass = extrude(c.plane, q.glass, pane, 'g', { k: 'glazing' });
  if (!q.sash) return [glass];
  const d: Span = [frame[0] + fd * 0.22, frame[1] - 18];
  if (shaped) return [ringSolid(c, q.outline, q.glass, d, 'a', 'sash color'), glass];
  return [...boxFrame(c, x, z, t.frame.sash, d, 'sash color'), glass];
}

function frameSolids(c: Axo): Solid[] {
  const { t, frame } = c;
  const p = picParts(t);
  const shaped = t.shape.kind !== 'rect';
  const door = t.kind === 'door';
  const k = 'fw fd color';
  const [x, z]: [Span, Span] = [
    [t.joint, t.width - t.joint],
    [door ? 0 : t.joint, t.height - t.joint],
  ];
  const out = shaped
    ? [ringSolid(c, p.outer, p.inner, frame, 'a', k)]
    : boxFrame(c, x, z, t.frame.width, frame, k, !door);
  for (const b of p.bars)
    out.push(prism(c, [b.rect.x0, b.rect.x1], [b.rect.z0, b.rect.z1], frame, 'a', 'bar color'));
  if (door && t.door.threshold > 0) out.push(prism(c, x, [0, t.door.threshold], frame, 'a', 'thr'));
  return [...out, ...p.panels.flatMap((q) => panelSolids(c, q, shaped))];
}

/** Parapety a zábradlí; u střechy lemování. */
function extras(c: Axo, exterior: boolean): Solid[] {
  const { t, total, frame } = c;
  const [w, h] = [t.width, t.height];
  const out: Solid[] = [];
  const j = t.joint;
  if (t.roof) {
    if (t.roof.flashing === 'none') return out;
    const f = (t.roof.flashingWidth ?? 50) + 40;
    const d: Span = [-14, 0];
    const k = 'flash flw';
    out.push(prism(c, [-f, 0], [-f, h + f], d, 'c', k), prism(c, [w, w + f], [-f, h + f], d, 'c', k));
    out.push(prism(c, [0, w], [h, h + f], d, 'c', k), prism(c, [0, w], [-f - 60, 0], d, 'c', k));
    return out;
  }
  const { inner, outer } = t.sills;
  if (outer.on && exterior) {
    const e = sillSide(t, 'outer');
    out.push(
      ...board(c, 'sout soutover soutside', [j - 14, j], [0, frame[0]], [-outer.overhang, 0], e, false),
    );
  }
  if (inner.on) {
    const e = sillSide(t, 'inner');
    const z: Span = [j + 12 - inner.thickness, j + 12];
    const nose: Span = [Math.max(total, frame[1]), total + inner.overhang];
    out.push(...board(c, 'sin sinover sinside sinth', z, [frame[1], total], nose, e, true));
  }
  if (t.railing > 0) {
    const d = Math.max(0, frame[0] - 90);
    for (const k of [1, 0.66, 0.33])
      out.push(prism(c, [j, w - j], [t.railing * k - 20, t.railing * k + 20], [d, d + 30], 'c', 'rail'));
  }
  return out;
}

/** 3D náhled zevnitř (jako pohled), nebo zvenku. */
export function axonometry(
  t: WindowType,
  { w, h }: ViewSize = PREVIEW,
  outside = false,
  turn = { az: 0, el: 0 },
): string {
  const [sin, cos] = [Math.sin(rad(SLOPE)), Math.cos(rad(SLOPE))];
  const seat = t.roof ? seatOf(t.roof) : 0;
  const d = wallDepths(t);
  const c: Axo = {
    t,
    // u × v míří dovnitř: d roste od vnějšího líce k vnitřnímu.
    plane: { o: [0, 0, 0], u: [1, 0, 0], v: t.roof ? [0, -cos, sin] : [0, 0, 1] },
    total: t.roof ? 300 : d.total,
    frame: t.roof ? [-(t.frame.depth - seat), seat] : [d.front, d.back],
  };
  const below = t.roof ? 420 : Math.max(0, Math.min(t.sill, 900));
  const start = outside ? { az: 118, el: t.roof ? 38 : 16 } : { az: -62, el: t.roof ? -30 : 16 };
  const view = { az: start.az + turn.az, el: Math.max(-80, Math.min(80, start.el + turn.el)) };
  const v = toward(view);
  const scene = [
    ...around(c, 420, below, 420),
    ...frameSolids(c),
    ...extras(c, d.exterior),
    ...handleSolids(t, c.plane, c.frame, v),
  ];
  const o = { w, h, ...view, pad: 14, cls: 'wp', label: `${esc(t.name)} – 3D` };
  // Prstence tvarovaných oken obsah obepínají, kvádry to nejsou – tam zbývá řazení po kouscích.
  if (t.shape.kind !== 'rect') return renderSolids(scene, { ...o, step: 130 });
  const { u, v: up } = c.plane;
  const local: P3 = [dot(v, u), dot(v, up), dot(v, cross(u, up))];
  const boxes = scene.map((s) => boxOf(c, s));
  const sorted = orderBoxes(boxes, local).map((i) => scene[i] as Solid);
  return renderSolids(sorted, { ...o, ordered: true });
}
