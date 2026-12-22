// Tvar kusu nábytku v IFC (navrh-3d-tvary T6): IfcRepresentationMap s tělesy v soustavě kusu, kusy na ni
// odkazují přes IfcMappedItem – deset stejných umyvadel má v souboru jednu síť. Kvádr a deska =
// IfcExtrudedAreaSolid, oblé tvary = IfcTriangulatedFaceSet. Materiály dílů = IfcMaterial nebo
// IfcMaterialConstituentSet, části tvaru k nim váže IfcShapeAspect stejného jména.
import type { CabinetSolid, Id, Model } from '@bim-light/core';
import { dir3, point2, point3, type IfcContext } from './context.ts';
import { localParts, type Axis, type Extrusion, type Frame, type Mesh, type Part } from './local-parts.ts';
import { material } from './materials.ts';
import { bool, en, int, str, type Raw } from './step.ts';
import { SurfaceStyles, type Look } from './surface-style.ts';

/** Díly jednoho vzhledu: barva, materiál a tělesa. */
export interface LookGroup {
  readonly look: Look;
  readonly materialId: Id | null;
  readonly parts: readonly Part[];
}

/** Zapsaný tvar: mapa geometrie a materiál (null = žádný díl materiál nemá). */
export interface WrittenShape {
  readonly map: Raw;
  readonly material: Raw | null;
}

/** Tělesa kusu po vzhledech v soustavě kusu; stejný dílec a materiál = jedno těleso (deska s výřezem). */
export function lookGroups(
  solids: readonly CabinetSolid[],
  frame: Frame,
  lookOf: (s: CabinetSolid) => Look,
): LookGroup[] {
  const groups = new Map<
    string,
    { look: Look; materialId: Id | null; boards: Map<string, CabinetSolid[]> }
  >();
  for (const s of solids) {
    const look = lookOf(s);
    const key = s.materialId ?? `${look.name}|${look.color}`;
    const g = groups.get(key) ?? { look, materialId: s.materialId, boards: new Map() };
    groups.set(key, g);
    g.boards.set(s.boardId, [...(g.boards.get(s.boardId) ?? []), s]);
  }
  return [...groups.values()].flatMap(({ look, materialId, boards }) => {
    const parts = [...boards.values()].flatMap((list) => localParts(list, frame));
    return parts.length ? [{ look, materialId, parts }] : [];
  });
}

const isMesh = (p: Part): p is Mesh => 'triangles' in p;

export class ShapeWriter {
  private readonly styles: SurfaceStyles;
  private readonly mats = new Map<Id, Raw>();
  private readonly axes: Readonly<Record<Axis, readonly [Raw, Raw]>>;
  private readonly up: Raw;
  private readonly identity: Raw;

  constructor(
    private readonly c: IfcContext,
    private readonly m: Model,
  ) {
    this.styles = new SurfaceStyles(c);
    const [x, y, z] = [dir3(c.w, 1, 0, 0), dir3(c.w, 0, 1, 0), dir3(c.w, 0, 0, 1)];
    // Osa vytažení a osa u obrysu (local-parts.ts, PLANE).
    this.axes = { 0: [x, y], 1: [y, z], 2: [z, x] };
    this.up = z;
    const at = point3(c.w, 0, 0, 0);
    this.identity = c.w.add('IfcCartesianTransformationOperator3D', [null, null, at, null, null]);
  }

  private curve(pts: readonly (readonly [number, number])[]): Raw {
    const ps = pts.map(([x, y]) => point2(this.c.w, x, y));
    return this.c.w.add('IfcPolyline', [[...ps, ps[0] as Raw]]);
  }

  private profile(p: Extrusion): Raw {
    const { w } = this.c;
    if (p.rect) return w.add('IfcRectangleProfileDef', [en('AREA'), null, null, ...p.rect.size]);
    const outer = this.curve(p.outer ?? []);
    if (!p.holes?.length) return w.add('IfcArbitraryClosedProfileDef', [en('AREA'), null, outer]);
    const holes = p.holes.map((h) => this.curve(h));
    return w.add('IfcArbitraryProfileDefWithVoids', [en('AREA'), null, outer, holes]);
  }

  private extruded(p: Extrusion): Raw {
    const { w } = this.c;
    const [u, v] = p.rect?.at ?? [0, 0];
    const at = { 0: [p.lo, u, v], 1: [v, p.lo, u], 2: [u, v, p.lo] }[p.axis] as [number, number, number];
    const place = w.add('IfcAxis2Placement3D', [point3(w, ...at), ...this.axes[p.axis]]);
    return w.add('IfcExtrudedAreaSolid', [this.profile(p), place, this.up, p.hi - p.lo]);
  }

  private faceSet(p: Mesh): Raw {
    const { w } = this.c;
    const list = w.add('IfcCartesianPointList3D', [p.points, null]);
    const tris = p.triangles.map((t) => t.map((i) => int(i + 1)));
    return w.add('IfcTriangulatedFaceSet', [list, null, bool(p.closed), tris, null]);
  }

  private representation(items: readonly Raw[], type: string): Raw {
    return this.c.w.add('IfcShapeRepresentation', [this.c.body, str('Body'), str(type), items]);
  }

  /** Zapíše tvar: tělesa s barvou, mapu a materiály. */
  write(groups: readonly LookGroup[]): WrittenShape {
    const { w } = this.c;
    const typeOf = (parts: readonly Part[]) =>
      parts.every(isMesh) ? 'Tessellation' : parts.some(isMesh) ? 'SurfaceOrSolidModel' : 'SweptSolid';
    const made = groups.map((g) => {
      const items = g.parts.map((p) => (isMesh(p) ? this.faceSet(p) : this.extruded(p)));
      for (const it of items) this.styles.apply(it, g.look);
      return { ...g, items };
    });
    const body = this.representation(
      made.flatMap((g) => g.items),
      typeOf(groups.flatMap((g) => g.parts)),
    );
    const map = w.add('IfcRepresentationMap', [this.c.origin, body]);
    const named = made.filter((g) => g.materialId);
    if (made.length > 1)
      for (const g of named) {
        const rep = this.representation(g.items, typeOf(g.parts));
        w.add('IfcShapeAspect', [[rep], str(this.partName(g, named)), null, bool(true), map]);
      }
    return { map, material: this.materials(named, made.length) };
  }

  /** Jméno části = materiál; dva materiály stejného jména se odliší pořadím. */
  private partName(g: LookGroup, all: readonly LookGroup[]): string {
    const same = all.filter((x) => x.look.name === g.look.name);
    return same.length > 1 ? `${g.look.name} ${same.indexOf(g) + 1}` : g.look.name;
  }

  private materials(named: readonly LookGroup[], total: number): Raw | null {
    const mat = (g: LookGroup) => material(this.c, this.m, this.mats, g.materialId as Id);
    const first = named[0];
    if (!first) return null;
    if (total === 1) return mat(first);
    const parts = named.map((g) =>
      this.c.w.add('IfcMaterialConstituent', [str(this.partName(g, named)), null, mat(g), null, null]),
    );
    return this.c.w.add('IfcMaterialConstituentSet', [null, null, parts]);
  }

  /** Tvar jednoho kusu: odkaz na mapu bez posunu (polohu nese umístění kusu). */
  use(s: WrittenShape): Raw {
    const item = this.c.w.add('IfcMappedItem', [s.map, this.identity]);
    return this.c.w.add('IfcProductDefinitionShape', [
      null,
      null,
      [this.representation([item], 'MappedRepresentation')],
    ]);
  }
}
