// 3D tělesa podhledů: desky skladby v ploše úrovní a čela, kaslíky a LED pásky ze společného výpočtu (ceiling/edge-bodies.ts) v barvě materiálu; rošt ani
// závěsy se nemodelují (návrh podhledů, kap. 5).
import type { MultiPolygon } from 'polygon-clipping';
import type { Vec3 } from '../covering/frame.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import { boardAreas, ceilingBoards, ceilingFaces, type CeilingFace } from '../ceiling/edge-bodies.ts';
import { panelGrid, teeStrips } from '../ceiling/panel-grid.ts';
import { holeMarks } from '../ceiling/panel-hatch.ts';
import { shownCeilings } from '../ceiling/shown.ts';
import type { CeilingRegion, CeilingSolved } from '../ceiling/solve.ts';
import { atticBodies, type AtticBody } from '../ceiling/attic-bodies.ts';
import type { Id } from '../ids/global-id.ts';
import type { TriMesh } from '../mesh/types.ts';
import type { Model } from '../model/types.ts';
import type { GraphicView } from '../view/types.ts';
import { materialOpacity, type Solid } from './solids.ts';
import { lookOf, withLook, type SurfaceLook } from './surface.ts';

const FALLBACK_COLOR = '#e4e4df';
/** LED pásek a hliníkové profily nemají materiál skladby. */
const PART_COLOR: Partial<Record<CeilingFace['role'], string>> = { led: '#ffe2a0', metal: '#b9bdc1' };

/** Co k desce patří navíc: pásnice T roštu pod kazetami, textilie nad lamelami, díry děrované desky. */
export interface PanelBody {
  readonly kind: 'tee' | 'felt' | 'holes';
  readonly z0: number;
  readonly z1: number;
  readonly polygons: readonly PlanePolygon[];
}
const PANEL_COLOR: Readonly<Record<PanelBody['kind'], string>> = {
  ...{ tee: '#d9d9d3', felt: '#26282b', holes: '#5d6064' },
};
/** Pásnice T24 a tloušťka textilie (mm). */
const [TEE, FLANGE, FELT] = [24, 2, 1] as const;

function panelBodies(m: Model, s: CeilingSolved): PanelBody[] {
  return boardAreas(m, s).flatMap((r): PanelBody[] => {
    const { panel, grid } = r.type;
    if (panel?.kind === 'slat') return [{ kind: 'felt', z0: r.top, z1: r.top + FELT, polygons: r.polygons }];
    if (panel?.kind === 'perforated')
      return [{ kind: 'holes', z0: r.bottom, z1: r.bottom, polygons: holeMarks(r.polygons) }];
    const tiles = grid.kind === 'tee' ? panelGrid(s, r.levelId) : null;
    if (!tiles) return [];
    return [
      { kind: 'tee', z0: r.bottom - FLANGE, z1: r.bottom, polygons: teeStrips(tiles, TEE, r.polygons) },
    ];
  });
}

/** Podhled s hotovými plochami: vstup přírůstkové scény, stejná data = tatáž tělesa. */
export interface ShownCeilingBody {
  readonly id: Id;
  readonly storeyId: Id;
  readonly regions: readonly CeilingRegion[];
  readonly faces: readonly CeilingFace[];
  readonly panels: readonly PanelBody[];
  /** Šikminy a kolínka podkroví po vrstvách. */
  readonly attic: readonly AtticBody[];
  readonly look: SurfaceLook;
}

export const shownCeilingBodies = (m: Model, view: GraphicView): ShownCeilingBody[] =>
  shownCeilings(m, view).map(({ s, g }) => ({
    id: s.ceiling.id,
    storeyId: s.ceiling.storeyId,
    regions: ceilingBoards(m, s),
    faces: ceilingFaces(m, s),
    panels: panelBodies(m, s),
    attic: s.slopes.length ? atticBodies(m, s, true) : [],
    look: lookOf(g.effect),
  }));

const ring = (pts: PlanePolygon['outer']) => pts.map((p): [number, number] => [p.x, p.y]);
const multi = (shape: readonly PlanePolygon[]): MultiPolygon =>
  shape.map((p) => [ring(p.outer), ...p.holes.map(ring)]);

const xyz = (p: Vec3 | undefined) => (p ? [p.x, p.y, p.z] : []);
/** Síť jako trojice bodů a její zlomy jako úsečky. */
const soup = (m: TriMesh): number[] => m.triangles.flatMap((i) => xyz(m.points[i]));
const creases = (m: TriMesh): number[] =>
  m.edges.flatMap((l) =>
    l.slice(1).flatMap((b, i) => [...xyz(m.points[l[i] as number]), ...xyz(m.points[b])]),
  );

/** Odstup značky díry pod deskou (mm). */
const DECAL = 0.5;
/** Vypuklý obrys jako trojúhelníky viditelné zdola. */
const fan = (ring: PlanePolygon['outer'], z: number): number[] =>
  ring.slice(2).flatMap((c, i) => [ring[0], c, ring[i + 1]].flatMap((p) => (p ? [p.x, p.y, z] : [])));

export function ceilingSolids3d(m: Model, c: ShownCeilingBody): Solid[] {
  const solid = (materialId: Id, z0: number, z1: number, polygons: readonly PlanePolygon[]): Solid => {
    const mat = m.materials[materialId];
    return {
      elementId: c.id,
      materialId,
      color: mat?.color ?? FALLBACK_COLOR,
      opacity: materialOpacity(mat),
      slabs: [{ z0, z1, shape: multi(polygons) }],
    };
  };
  const boards = c.regions.flatMap((r) => {
    let z = r.bottom;
    return r.type.layers.map((l) => {
      const z0 = z;
      z += l.thickness;
      return solid(l.materialId, z0, z, r.polygons);
    });
  });
  const faces = c.faces.map((x): Solid => {
    const plain = solid(x.type.layers[0]?.materialId ?? '', x.z0, x.z1, x.polygons);
    const color = PART_COLOR[x.role];
    const own = color ? { ...plain, materialId: null, color, opacity: 1 } : plain;
    return x.mesh ? { ...own, slabs: [], mesh: soup(x.mesh), edges: creases(x.mesh) } : own;
  });
  const attic = c.attic.map((x): Solid => {
    const plain = solid(x.type.layers[x.layer ?? 0]?.materialId ?? '', x.z0, x.z1, x.polygons);
    return x.mesh ? { ...plain, slabs: [], mesh: soup(x.mesh), edges: creases(x.mesh) } : plain;
  });
  const panels = c.panels.map((x): Solid => {
    const base = { elementId: c.id, materialId: null, color: PANEL_COLOR[x.kind], opacity: 1 };
    if (x.kind !== 'holes') return { ...base, slabs: [{ z0: x.z0, z1: x.z1, shape: multi(x.polygons) }] };
    return { ...base, slabs: [], mesh: x.polygons.flatMap((p) => fan(p.outer, x.z0 - DECAL)), decal: true };
  });
  return withLook([...boards, ...faces, ...attic, ...panels], c.look);
}
