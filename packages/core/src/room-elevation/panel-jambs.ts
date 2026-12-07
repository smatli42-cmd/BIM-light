// Ostění a niky v panelu stěny výkresu obkladu (připomínka uživatele 2026-12-07 / D): dno niky leží rovnoběžně
// s lícem, takže je v pohledu vidět – kreslí se v obrysu niky (výplň a spárořez posunuté do roviny líce).
// Boky, nadpraží a parapet niky i ostění oken a dveří jsou na pohled kolmé – nekreslí se, ale počítají se do
// rozpisky (m² a dlaždice), aby výměra obkladu a malby seděla s výkazem.
import type { Vec2 } from '../geometry/index.ts';
import type { Segment } from '../covering/clip-line.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import type { CoveringSurface } from '../covering/surface-types.ts';
import type { SurfaceTiling } from '../covering/tiles.ts';
import type { TileLayout } from '../covering/tiling.ts';

const mv = (p: Vec2, dx: number): Vec2 => ({ x: p.x + dx, y: p.y });
const mvPoly = (p: PlanePolygon, dx: number): PlanePolygon => ({
  outer: p.outer.map((q) => mv(q, dx)),
  holes: p.holes.map((h) => h.map((q) => mv(q, dx))),
});
const mvSeg = (s: Segment, dx: number): Segment => ({ ...s, a: mv(s.a, dx), b: mv(s.b, dx) });

/** Rozvržení posunuté o `dx` po líci (kusy až při čtení, jako původní). */
function shiftLayout(l: TileLayout, dx: number): TileLayout {
  return {
    anchor: mv(l.anchor, dx),
    origin: mv(l.origin, dx),
    cross: mv(l.cross, dx),
    joints: l.joints.map((s) => mvSeg(s, dx)),
    get pieces() {
      return l.pieces.map((k) => ({ ...k, polygons: k.polygons.map((q) => mvPoly(q, dx)) }));
    },
    get whole() {
      return l.whole;
    },
    get cut() {
      return l.cut;
    },
    get narrow() {
      return l.narrow;
    },
  };
}

/** Dno niky v rovině líce: rámec dna začíná v u0 otvoru. */
function toFace(s: CoveringSurface): CoveringSurface {
  const dx = s.jambAt?.u0 ?? 0;
  return { ...s, polygons: s.polygons.map((q) => mvPoly(q, dx)) };
}

export interface PanelJambs {
  /** Dna nik v rovině líce (kreslí se). */
  readonly shown: readonly CoveringSurface[];
  readonly shownTilings: readonly SurfaceTiling[];
  /** Boky, nadpraží, parapety (jen do rozpisky). */
  readonly hidden: readonly CoveringSurface[];
  readonly hiddenTilings: readonly SurfaceTiling[];
}

/** Ostění úseku líce `ids` (plochy jamb téže stěny, strany a úseku) rozdělená na vidět / jen počítat. */
export function panelJambs(jambs: readonly CoveringSurface[], tilings: readonly SurfaceTiling[]): PanelJambs {
  const back = (s: CoveringSurface) => s.jambPart === 'back';
  const ids = new Set(jambs.map((s) => s.id));
  const mine = tilings.filter((t) => ids.has(t.surface.id));
  return {
    shown: jambs.filter(back).map(toFace),
    shownTilings: mine
      .filter((t) => back(t.surface))
      .map((t) => {
        const dx = t.surface.jambAt?.u0 ?? 0;
        return {
          ...t,
          surface: toFace(t.surface),
          polygons: t.polygons.map((q) => mvPoly(q, dx)),
          layout: shiftLayout(t.layout, dx),
        };
      }),
    hidden: jambs.filter((s) => !back(s)),
    hiddenTilings: mine.filter((t) => !back(t.surface)),
  };
}
