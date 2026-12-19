// Obrysy oblasti listu (navrh-pdf-podklad 4.5, PM3 – pdf_outlines): z čar kresby se složí uzavřené plochy
// i přes T-styky (lamela přiražená k hraně desky hranu nerozdělí na dva obrysy). Bere se kresba, ne kóty,
// popisy, šrafy, osy, elektro a razítko, ani čárkované čáry (skryté hrany, na přání hidden); AI to přepíše seznamem hladin.
// Obrys = body + vyboulení (jako BulgePath), plocha v jiné souvislé skupině čar uvnitř je otvor. Čísla 1…n
// v oblasti podle obsahu (největší první). Jen fakta – „tohle je deska“ rozhoduje AI (Rozhodl Code 11).
import { pathPolyline, segOf } from '../geometry/bulge-path.ts';
import type { Vec2 } from '../geometry/vec.ts';
import { boxOf } from './bbox.ts';
import { REF_TOL } from './clean.ts';
import { layerRole, type RefLayerRole } from './layers.ts';
import { outlineLayers } from './outline-layers.ts';
import { itemEdges, splitEdges } from './outline-edges.ts';
import { envelopeOf } from './outline-envelope.ts';
import { findCycles, ringArea, type RefCycle, type RefRing } from './outline-faces.ts';
import { regionHas, type RefRegion } from './regions.ts';
import type { RefItem, RefRect, RefSheet } from './types.ts';

export type { RefRing } from './outline-faces.ts';

export interface RefOutline {
  /** Číslo v oblasti (1 = největší). */
  readonly id: number;
  readonly ring: RefRing;
  readonly holes: readonly RefRing[];
  /** Obsah vnějšího obrysu v mm² papíru. */
  readonly area: number;
  readonly box: RefRect;
  /** Id položek listu, ze kterých obrys vznikl. */
  readonly src: readonly number[];
  /** Obrys z čárkovaných čar (skrytý díl, jen s volbou hidden). */
  readonly hidden?: true;
}

export interface RefOutlineOptions {
  /** Jen tyto hladiny (i jinak vynechané role); výchozí = outlineLayers (nábytek, jinak hladiny kresby).
   *  Čárkované čáry jen s hidden, a to jako samostatné obrysy (s plnými se nespojí). */
  readonly layers?: readonly string[];
  /** Přidat obrysy z čárkovaných čar (skryté díly) za ostatní, s příznakem hidden. */
  readonly hidden?: boolean;
  /** Jen vnější hranice souvislých skupin čar (deska se zuby lamel a židlí jako jeden obrys); skupina
   *  uvnitř jiné je otvor (fronta-nalezu-2 PK-4). */
  readonly outer?: boolean;
  /** Tolerance styků v mm papíru (výchozí jako čištění). */
  readonly tol?: number;
}

/** Role hladin, které do obrysů nepatří (kóty, popisy, šrafy, osy, elektro, razítko). */
export const OUTLINE_SKIP_ROLES: readonly RefLayerRole[] = [
  'title',
  'dimension',
  'text',
  'hatch',
  'electrical',
  'axis',
];

const GEOMETRY = new Set(['line', 'arc', 'circle', 'polyline', 'curve']);

/** Čáry kresby oblasti (všech hladin). */
export const outlineGeometry = (sheet: RefSheet, region: RefRegion | null) =>
  sheet.items.filter((it) => GEOMETRY.has(it.kind) && (!region || regionHas(region, it)));

/** Položky kresby oblasti pro obrysy a fakta; dashed = jen čárkované místo plných. */
export function outlineItems(
  sheet: RefSheet,
  region: RefRegion | null,
  layers?: readonly string[],
  dashed = false,
) {
  const only = layers?.length ? new Set(layers) : null;
  return outlineGeometry(sheet, region).filter(
    (it) =>
      (only ? only.has(it.layer) : !OUTLINE_SKIP_ROLES.includes(layerRole(it.layer))) &&
      itemDashed(it) === dashed,
  );
}

const itemDashed = (it: RefItem) => it.kind !== 'text' && !!it.dash?.length;

/** Body obrysu s oblouky rozloženými na tětivy (pro bod uvnitř). */
const ringPoly = (r: RefRing) => pathPolyline({ points: r.points, bulges: r.bulges, closed: true }, 5);

/** Bod uvnitř mnohoúhelníku (paprsek). */
export function insidePoly(poly: readonly Vec2[], p: Vec2): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i] as Vec2;
    const b = poly[j] as Vec2;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** Sloučí navazující úsečky na jedné přímce a oblouky na jedné kružnici; začátek vlevo dole. */
export function simplifyRing(r: RefRing, tol: number): RefRing {
  const pts = [...r.points];
  const ks = [...r.bulges];
  let i = 0;
  while (pts.length > 3 && i < pts.length) {
    const n = pts.length;
    const j = (i + 1) % n;
    const s0 = segOf(pts[i] as Vec2, pts[j] as Vec2, ks[i] ?? 0);
    const s1 = segOf(pts[j] as Vec2, pts[(j + 1) % n] as Vec2, ks[j] ?? 0);
    const merged = mergeSegs(s0, s1, tol);
    if (merged === null) {
      i++;
      continue;
    }
    ks[i] = merged;
    pts.splice(j, 1);
    ks.splice(j, 1);
    if (j < i) i--;
  }
  const start = pts.reduce(
    (b, p, n) =>
      p.x < (pts[b] as Vec2).x - tol ||
      (Math.abs(p.x - (pts[b] as Vec2).x) <= tol && p.y < (pts[b] as Vec2).y)
        ? n
        : b,
    0,
  );
  return {
    points: [...pts.slice(start), ...pts.slice(0, start)],
    bulges: [...ks.slice(start), ...ks.slice(0, start)],
  };
}

/** Vyboulení sloučeného úseku, nebo null (úseky nejdou sloučit). */
function mergeSegs(s0: ReturnType<typeof segOf>, s1: ReturnType<typeof segOf>, tol: number): number | null {
  if (!s0.arc && !s1.arc) {
    const s = segOf(s0.a, s1.b, 0);
    const d = s.length;
    if (d < tol) return null;
    const off = Math.abs((s1.b.x - s0.a.x) * (s0.b.y - s0.a.y) - (s1.b.y - s0.a.y) * (s0.b.x - s0.a.x)) / d;
    const along = (s0.b.x - s0.a.x) * (s1.b.x - s0.b.x) + (s0.b.y - s0.a.y) * (s1.b.y - s0.b.y);
    return off <= tol && along > 0 ? 0 : null;
  }
  if (!s0.arc || !s1.arc) return null;
  const same =
    Math.hypot(s0.arc.center.x - s1.arc.center.x, s0.arc.center.y - s1.arc.center.y) <= 2 * tol &&
    Math.abs(s0.arc.radius - s1.arc.radius) <= 2 * tol &&
    Math.sign(s0.arc.sweep) === Math.sign(s1.arc.sweep);
  const sweep = s0.arc.sweep + s1.arc.sweep;
  return same && Math.abs(sweep) < 2 * Math.PI - 1e-6 ? Math.tan(sweep / 4) : null;
}

/** Otvory: vnější hranice jiné skupiny čar leží v nejmenší ploše, která ji obklopuje. */
function holesOf(faces: readonly RefCycle[], outers: readonly RefCycle[]): Map<RefCycle, RefRing[]> {
  const holes = new Map<RefCycle, RefRing[]>();
  const polys = new Map(faces.map((f) => [f, ringPoly(f.ring)]));
  for (const o of outers) {
    const p = o.ring.points[0] as Vec2;
    let best: RefCycle | null = null;
    for (const f of faces)
      if (f.group !== o.group && f.area > -o.area && (!best || f.area < best.area))
        if (insidePoly(polys.get(f) as Vec2[], p)) best = f;
    if (best) holes.set(best, [...(holes.get(best) ?? []), o.ring]);
  }
  return holes;
}

/** Obrysy oblasti (nebo celého listu), největší první; skryté (hidden) až za plnými. */
export function findOutlines(
  sheet: RefSheet,
  region: RefRegion | null,
  opt: RefOutlineOptions = {},
): RefOutline[] {
  const tol = opt.tol ?? REF_TOL;
  const layers = outlineLayers(sheet, region, opt.layers).used;
  const outer = opt.outer === true;
  const solid = facesOf(outlineItems(sheet, region, layers), tol, outer);
  const hidden = opt.hidden ? facesOf(outlineItems(sheet, region, layers, true), tol, outer) : [];
  return [...solid, ...hidden.map((o) => ({ ...o, hidden: true as const }))].map((o, i) => ({
    ...o,
    id: i + 1,
  }));
}

/** Plochy z položek (outer = obálky skupin), největší první (id doplní volající). */
function facesOf(items: readonly RefItem[], tol: number, outer: boolean): Omit<RefOutline, 'id'>[] {
  const edges = splitEdges(items.flatMap(itemEdges), tol);
  const cycles = findCycles(edges, tol);
  const outers = cycles.filter((c) => c.area < -tol * tol);
  const all = outer ? outers.map((c) => envelopeOf(c, tol)) : cycles.filter((c) => c.area > tol * tol);
  const holes = holesOf(all, outers);
  const inner = new Set([...holes.values()].flat());
  const faces = outer ? all.filter((_, i) => !inner.has((outers[i] as RefCycle).ring)) : all;
  return [...faces]
    .sort((a, b) => b.area - a.area)
    .map((f) => {
      const ring = simplifyRing(f.ring, tol);
      const hs = (holes.get(f) ?? []).map((h) => simplifyRing(h, tol));
      return {
        ring,
        holes: hs,
        area: ringArea(ring),
        box: boxOf(ringPoly(ring)),
        src: [...f.src].sort((a, b) => a - b),
      };
    });
}

/** Nejmenší obrys, ve kterém bod leží (mimo jeho otvory); null = žádný. */
export function outlineAt(outlines: readonly RefOutline[], p: Vec2): RefOutline | null {
  let best: RefOutline | null = null;
  for (const o of outlines) {
    if (best && o.area >= best.area) continue;
    if (!insidePoly(ringPoly(o.ring), p)) continue;
    if (o.holes.some((h) => insidePoly(ringPoly(h), p))) continue;
    best = o;
  }
  return best;
}
