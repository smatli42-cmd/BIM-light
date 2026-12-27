// Obrysy dílů v pohledu (navrh-pdf-podklad 6.2, PM4; dotaz element.outline2d): každé konvexní těleso dílu
// se promítne do roviny pohledu (konvexní obal promítnutých vrcholů), kusy dílu se sjednotí (union.ts).
// Pohledy v soustavě prvního prvku: plan = (x, y), front = (x, z) od čela, back = (−x, z), left = (−y, z),
// right = (y, z); z od spodku prvku. Soustava světa (axes world, PK-2): osy x, y podlaží, z od spodku prvního
// prvku – výchozí pro půdorys, výkres i model jsou pak ve stejných souřadnicích (frame.at). Díl celý zakrytý bližším dílem je `hidden` (bok pod deskou v půdorysu).
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/vec.ts';
import { meshSilhouette } from '../mesh/index.ts';
import type { Model } from '../model/types.ts';
import { elementParts, type ElementAxes, type ElementPart } from './element-parts.ts';
import { convexHull, nth, ringArea, unionConvex } from './union.ts';
import { visiblePart, type VisiblePart } from './visible.ts';

export const OUTLINE_VIEWS = ['plan', 'front', 'back', 'left', 'right'] as const;
export type OutlineView = (typeof OUTLINE_VIEWS)[number];
export const OUTLINE_AXES = ['world', 'element'] as const;
export type OutlineAxes = (typeof OUTLINE_AXES)[number];

export interface PartOutline {
  readonly elementId: string;
  readonly partId: string;
  readonly name: string;
  /** Vnější obrys (proti směru hodin), mm pohledu. */
  readonly points: readonly Vec2[];
  readonly holes: readonly (readonly Vec2[])[];
  readonly area: number;
  readonly box: { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number };
  /** Vzdálenost nejbližšího bodu dílu od pozorovatele (menší = blíž), mm. */
  readonly near: number;
  readonly hidden: boolean;
  /** Viditelná část dílu zakrytého jen zčásti (PM5-7); celý viditelný / celý zakrytý díl ji nemá. */
  readonly visible?: VisiblePart;
}

const TOL = 0.05;

/** Bod modelu → bod pohledu a hloubka (menší = blíž pozorovateli). */
function project(a: ElementAxes, view: OutlineView, p: Vec3): { p: Vec2; d: number } {
  const dx = p.x - a.origin.x;
  const dy = p.y - a.origin.y;
  const x = dx * a.ex.x + dy * a.ex.y;
  const y = dx * a.ey.x + dy * a.ey.y;
  const z = p.z - a.z0;
  if (view === 'plan') return { p: { x, y }, d: -z };
  if (view === 'front') return { p: { x, y: z }, d: y };
  if (view === 'back') return { p: { x: -x, y: z }, d: -y };
  if (view === 'left') return { p: { x: -y, y: z }, d: x };
  return { p: { x: y, y: z }, d: -x };
}

const r1 = (v: number) => Math.round(v * 10) / 10 + 0;

function boxOf(pts: readonly Vec2[]) {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return {
    x0: r1(Math.min(...xs)),
    y0: r1(Math.min(...ys)),
    x1: r1(Math.max(...xs)),
    y1: r1(Math.max(...ys)),
  };
}

/** Obrysy jednoho dílu v pohledu od největšího (oddělená tělesa = víc obrysů); bez plochy v pohledu = nic. */
function partOutlines(a: ElementAxes, view: OutlineView, elementId: string, part: ElementPart) {
  let near = Infinity;
  const polys = part.faces.map((solid) => {
    const pts = solid.flat().map((v) => project(a, view, v));
    for (const q of pts) near = Math.min(near, q.d);
    return convexHull(pts.map((q) => q.p));
  });
  const mesh = part.mesh;
  if (mesh) for (const v of mesh.points) near = Math.min(near, project(a, view, v).d);
  const rings = mesh
    ? meshSilhouette(mesh, {
        flat: (v) => project(a, view, v).p,
        depth: (v) => project(a, view, v).d,
      }).flatMap((g) => [g.outer, ...g.holes])
    : unionConvex(polys, TOL / 10);
  const loops = rings.map((l) => l.map((p) => ({ x: r1(p.x), y: r1(p.y) })));
  const outers = loops.filter((l) => ringArea(l) > 0).sort((x, y) => ringArea(y) - ringArea(x));
  return outers
    .filter((o, i) => i === 0 || ringArea(o) >= 1)
    .map((outer) => {
      const holes = loops.filter((l) => ringArea(l) < 0 && l.every((p) => covers(outer, p)));
      const area = Math.round(ringArea(outer) + holes.reduce((s, h) => s + ringArea(h), 0));
      const box = boxOf(outer);
      return {
        elementId,
        partId: part.partId,
        name: part.name,
        points: outer,
        holes,
        area,
        box,
        near: r1(near),
      };
    });
}

/** Leží bod uvnitř mnohoúhelníku nebo na jeho hraně (tolerance TOL)? */
function onEdge(poly: readonly Vec2[], p: Vec2): boolean {
  return poly.some((a, i) => {
    const b = nth(poly, (i + 1) % poly.length);
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const t = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (l * l);
    return t >= 0 && t <= 1 && Math.hypot(p.x - a.x - (b.x - a.x) * t, p.y - a.y - (b.y - a.y) * t) <= TOL;
  });
}

function covers(poly: readonly Vec2[], p: Vec2): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = nth(poly, i);
    const b = nth(poly, j);
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const t = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (l * l);
    const q = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    if (t >= 0 && t <= 1 && Math.hypot(p.x - q.x, p.y - q.y) <= TOL) return true;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

type Raw = Omit<PartOutline, 'hidden'>;
/** Bod zakrytý dílem q: uvnitř vnějšího obrysu a ne uvnitř jeho otvoru (hrana otvoru ještě zakrývá). */
const coveredBy = (q: Raw, v: Vec2) =>
  covers(q.points, v) && !q.holes.some((h) => covers(h, v) && !onEdge(h, v));
/** Díl celý zakrytý bližším dílem (navrh-pdf-podklad 6.2). */
export const hiddenBy = (p: Raw, all: readonly Raw[]) =>
  all.some((q) => q !== p && q.near < p.near - TOL && p.points.every((v) => coveredBy(q, v)));

function withVisibility(p: Raw, all: readonly Raw[]): PartOutline {
  if (hiddenBy(p, all)) return { ...p, hidden: true };
  const v = visiblePart(p, all);
  return v ? { ...p, hidden: false, visible: v } : { ...p, hidden: false };
}

/** Soustava pohledu: prvního prvku, nebo světa (výchozí v půdorysu, fronta-nalezu-2 PK-2). */
function axesOf(first: ElementAxes, view: OutlineView, mode?: OutlineAxes): [OutlineAxes, ElementAxes] {
  const m = mode ?? (view === 'plan' ? 'world' : 'element');
  if (m === 'element') return [m, first];
  return [m, { origin: { x: 0, y: 0 }, ex: { x: 1, y: 0 }, ey: { x: 0, y: 1 }, z0: first.z0 }];
}

/** Obrysy dílů prvků v pohledu (soustava světa, nebo prvního prvku). */
export function elementOutlines(m: Model, ids: readonly string[], view: OutlineView, mode?: OutlineAxes) {
  const els = ids.map((id) => elementParts(m, id));
  const first = els[0]?.axes;
  if (!first) return { view, axes: mode ?? 'element', elements: [] };
  const [used, axes] = axesOf(first, view, mode);
  const raw = els.map((e) => ({
    e,
    parts: e.parts.flatMap((p) => partOutlines(axes, view, e.elementId, p)),
  }));
  const all = raw.flatMap((r) => r.parts);
  return {
    view,
    axes: used,
    elements: raw.map(({ e, parts }) => ({
      elementId: e.elementId,
      kind: e.kind,
      name: e.name,
      parts: parts.map((p) => withVisibility(p, all)),
    })),
  };
}
