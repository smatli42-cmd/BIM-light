// Kus desky v náhledu předmětu (doplnění uživatele 2026-12-22): ukáže, jak předmět v desce sedí – poloha desky podle
// osazení a otvor z tvaru předmětu, tedy tentýž výpočet jako v projektu. Deska je jen v náhledu: nikam se neukládá,
// nevkládá a nepočítá do měr, výkazu ani IFC.
import { difference, polygonsArea, rect, unionRings, type PlanePolygon } from '../../covering/polygon.ts';
import type { Vec2 } from '../../geometry/index.ts';
import { meshSilhouette, type MeshView } from '../../mesh/index.ts';
import { convexHull } from '../../outline2d/union.ts';
import type { ItemTemplate } from '../templates/spec.ts';
import type { ItemBox, ItemParams, ItemShape, ItemType } from '../types.ts';
import { cutRing } from './opening.ts';
import { seatingOf } from './resolve.ts';
import { faceHeight, seatedShape } from './shape.ts';
import type { SeatingKind } from './types.ts';

/** Tloušťka desky v náhledu (běžná pracovní deska). */
const THICKNESS = 38;
/** Přesah desky kolem předmětu: díl jeho větší míry v mezích (mm). */
const MARGIN = { part: 0.15, min: 25, max: 90 } as const;
/** Řez vede kousek vedle osy, aby neprošel přesně vrcholem obrysu. */
const NUDGE = 0.013;

/** Rozsah řezané desky v pohledu (vodorovně a výška). */
export interface CounterSection {
  readonly lo: number;
  readonly hi: number;
}

/** Deska náhledu v soustavě kusu. */
export interface PreviewCounter {
  readonly kind: SeatingKind;
  readonly z0: number;
  readonly z1: number;
  /** Půdorys desky s vyříznutým otvorem. */
  readonly polygons: readonly PlanePolygon[];
  /** Řez deskou středem největšího otvoru: v pohledu zepředu a z boku. */
  readonly front: readonly CounterSection[];
  readonly side: readonly CounterSection[];
}

/** Úseky plochy na přímce `at` (osa `axis` = směr přímky). */
function along(ps: readonly PlanePolygon[], axis: 'x' | 'y', at: number): CounterSection[] {
  const other = axis === 'x' ? 'y' : 'x';
  const hits = ps
    .flatMap((p) => [p.outer, ...p.holes])
    .flatMap((r) =>
      r.flatMap((a, i) => {
        const b = r[(i + 1) % r.length] ?? a;
        if (a[other] > at === b[other] > at) return [];
        return [a[axis] + ((b[axis] - a[axis]) * (at - a[other])) / (b[other] - a[other])];
      }),
    )
    .sort((a, b) => a - b);
  return hits.flatMap((lo, i) => (i % 2 ? [] : [{ lo, hi: hits[i + 1] ?? lo }]));
}

const middle = (r: readonly Vec2[]): Vec2 => {
  const [xs, ys] = [r.map((p) => p.x), r.map((p) => p.y)];
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
};

/** Obrys desky kolem těles a otvorů kusu s přesahem. */
function slabRing(s: ItemShape, holes: readonly (readonly Vec2[])[]): Vec2[] {
  const xs = [...s.boxes.flatMap((b) => [b.x, b.x + b.dx]), ...holes.flatMap((h) => h.map((p) => p.x))];
  const ys = [...s.boxes.flatMap((b) => [b.y, b.y + b.dy]), ...holes.flatMap((h) => h.map((p) => p.y))];
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const [y0, y1] = [Math.min(...ys), Math.max(...ys)];
  const m = Math.min(MARGIN.max, Math.max(MARGIN.min, Math.max(x1 - x0, y1 - y0) * MARGIN.part));
  return rect(x0 - m, y0 - m, x1 + m, y1 + m);
}

/** Deska k náhledu předmětu v daném osazení; null = předmět osazení nemá (náhled beze změny). */
export function previewCounter(
  t: ItemTemplate,
  type: Pick<ItemType, 'seating'>,
  p: ItemParams,
): PreviewCounter | null {
  const seat = seatingOf(t, type, p);
  if (!seat) return null;
  const s = seatedShape(t, type, p);
  if (!s.boxes.length) return null;
  const face = faceHeight(s);
  const holes = (s.cuts ?? []).map(cutRing).filter((r) => r.length > 2);
  const slab = slabRing(s, holes);
  const polygons = difference([{ outer: slab, holes: [] }], holes);
  const area = (r: readonly Vec2[]) => polygonsArea([{ outer: r, holes: [] }]);
  const at = middle([...holes].sort((a, b) => area(b) - area(a))[0] ?? slab);
  const z0 = seat.kind === 'under' ? face : face - THICKNESS;
  return {
    ...{ kind: seat.kind, z0, z1: z0 + THICKNESS, polygons },
    front: along(polygons, 'x', at.y + NUDGE),
    side: along(polygons, 'y', at.x + NUDGE),
  };
}

const FRONT: MeshView = { flat: (p) => ({ x: p.x, y: p.z }), depth: (p) => -p.y };

/** Obrys dílu v pohledu zepředu (x, z). */
function frontOf(b: ItemBox): PlanePolygon[] {
  if (b.mesh) return meshSilhouette(b.mesh, FRONT);
  if (b.pieces?.length)
    return unionRings(b.pieces.map((pc) => convexHull([...pc.a, ...pc.b].map(FRONT.flat))));
  return [{ outer: rect(b.x, b.z, b.x + b.dx, b.z + b.dz), holes: [] }];
}

/** Obrázek osazeného předmětu zepředu: díly od zadních k předním (x, z) a deska v řezu. */
export interface SeatedPicture {
  readonly parts: readonly { readonly role: string; readonly polygons: readonly PlanePolygon[] }[];
  readonly counter: PreviewCounter;
}

/** Náhled předmětu s deskou (nástroj Předmět, typ); null = předmět osazení nemá. */
export function seatedPicture(
  t: ItemTemplate,
  type: Pick<ItemType, 'seating'>,
  p: ItemParams,
): SeatedPicture | null {
  const counter = previewCounter(t, type, p);
  if (!counter) return null;
  const parts = [...seatedShape(t, type, p).boxes]
    .filter((b) => b.dz > 0)
    .sort((a, b) => a.y + a.dy - (b.y + b.dy))
    .map((b) => ({ role: b.role, polygons: frontOf(b) }));
  return { parts, counter };
}
