// Podhled v podkroví (návrh podhledů P10): kde je střecha níž než vodorovná část, vede podhled po krokvích. Viditelný líc
// šikminy je rovnoběžný se spodním lícem střechy, níž o rošt s deskou. Nic z toho se neukládá, změna střechy ho přepočítá.
import { cleanRing } from '../covering/clean-ring.ts';
import { difference, intersectPolys, polygonsArea, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { lowestPart } from '../wall-roof/lowest.ts';
import { aboveLevel } from '../wall-roof/prisms.ts';
import { zAt, type ZPlane } from '../wall-roof/underside.ts';
import type { AboveFace } from './above.ts';
import { ceilingThickness } from './library.ts';
import type { CeilingAttic, CeilingGridKind, CeilingType } from './types.ts';

/** Výška profilů roštu pod krokvemi (mm). */
const GRID_DEPTH: Readonly<Record<CeilingGridKind, number>> = {
  ...{ single: 27, double: 54, timber: 30, span: 50, tee: 38 },
};
/** Menší kousek je zaokrouhlení hrany (mm²). */
const LEAST = 1e4;

/** Kolmá mezera od spodního líce střechy k viditelnému líci šikminy (mm): zadaná, jinak rošt a desky. */
export const atticGap = (a: CeilingAttic, t: CeilingType): number =>
  a.gap ?? GRID_DEPTH[t.grid.kind] + ceilingThickness(t);

/** Kolikrát je svislá míra delší než kolmá. */
export const steep = (p: ZPlane): number => Math.hypot(1, p.a, p.b);
export const slopeAngle = (p: ZPlane): number => (Math.atan(Math.hypot(p.a, p.b)) * 180) / Math.PI;

/** Rovina posunutá kolmo dolů o `gap`. */
export const lowered = <F extends ZPlane>(f: F, gap: number): F => ({ ...f, c: f.c - gap * steep(f) });

/** Šikmá plocha podhledu pod jednou rovinou střechy. */
export interface SlopePart {
  readonly levelId: Id;
  readonly roofId: Id;
  /** Viditelný líc. */
  readonly plane: ZPlane;
  readonly polygons: readonly PlanePolygon[];
  readonly type: CeilingType;
}

/** Skutečná (ne půdorysná) plocha šikminy (mm²). */
export const slopeArea = (p: SlopePart): number => polygonsArea(p.polygons) * steep(p.plane);

/** Nejvyšší místo líců nad plochami: tady se šikminy sejdou. */
export function apexOf(plan: readonly PlanePolygon[], faces: readonly AboveFace[]): number | null {
  const tops = faces.flatMap((f, i) =>
    lowestPart(plan, faces, i)
      .filter((p) => polygonsArea([p]) > LEAST)
      .flatMap((p) => p.outer.map((q) => zAt(f, q))),
  );
  return tops.length ? Math.max(...tops) : null;
}

interface Under {
  readonly levelId: Id;
  readonly type: CeilingType;
  readonly plan: readonly PlanePolygon[];
  readonly bottom: number;
}

/** Střešní okna podhled neruší, jen v něm mají otvor. */
export const windowsOf = (m: Model, roofId: Id) =>
  Object.values(m.slabOpenings)
    .filter((o) => o.roofPlace && o.hostIds.includes(roofId))
    .map((o) => o.outline);

/**
 * Obrysy bez ostnů: u natočeného domu se hrana na hřebeni vracela po sobě a zlom se počítal dvakrát, u valby vybíhal
 * osten vodorovné části po nároží až k předstěně a pohled v řezu ho kreslil jako čáru nad střechou.
 */
export const cleaned = (polys: readonly PlanePolygon[]): PlanePolygon[] =>
  polys.flatMap((p) => {
    const outer = cleanRing(p.outer);
    return outer ? [{ outer, holes: p.holes.map(cleanRing).filter((h) => h !== null) }] : [];
  });

/** Šikminy jedné úrovně: části pod vodorovnou výškou a nad podlahou. */
export function slopesUnder(
  m: Model,
  l: Under,
  faces: readonly AboveFace[],
  floor: number,
  keep: (hole: readonly Vec2[]) => boolean,
): SlopePart[] {
  return faces.flatMap((face, i): SlopePart[] => {
    if (face.kind !== 'roof' || !intersectPolys(l.plan, face.region).length) return [];
    const under = lowestPart(l.plan, faces, i);
    const flat = aboveLevel(under, face, l.bottom);
    const cut = [...flat.map((p) => p.outer), ...windowsOf(m, face.id).filter(keep)];
    const whole = aboveLevel(cut.length ? difference(under, cut) : under, face, floor);
    const polygons = cleaned(whole).filter((p) => polygonsArea([p]) > LEAST);
    const { a, b, c } = face;
    return polygons.length
      ? [{ levelId: l.levelId, roofId: face.id, plane: { a, b, c }, polygons, type: l.type }]
      : [];
  });
}
