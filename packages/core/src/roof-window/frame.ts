// Souřadnice střešního okna v rovině střechy (návrh střešních oken 3.1, 3.2): osa u po okapu (směr hrany
// obrysu), v nahoru po spádnici v rovině, w kolmo k rovině ven (nahoru). Počátek = začátek hrany obrysu
// na referenční čáře (referenční rovina = spodní líc nosné vrstvy, roof/queries.ts). Bod (s, t, w) = počátek
// + s·u + t·v + w·n. Výška spodní hrany (SH) se měří na spodní hraně rámu ve spodním líci rámu. Jen výpočet.
import type { Vec3 } from '../covering/frame.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { EdgeLine } from '../roof/edge-lines.ts';
import { roofGeometry, type RoofGeometry, type RoofPlane } from '../roof/planes.ts';
import { findRoof, roofLayerOffsets, roofLayers } from '../roof/queries.ts';
import type { Roof } from '../roof/types.ts';
import type { RoofOpeningPlace, SlabOpening } from '../slab-opening/types.ts';
import type { WindowType } from '../window/types.ts';

/** Výchozí hloubka rámu, když otvor nemá výplň (prázdný kolmý prostup). */
export const ROOF_OPENING_DEPTH = 130;
/** Spodní líc rámu pod horním lícem latí při standardní montáži; zapuštěná montáž níž o (mm). */
export const ROOF_SEAT = 49;
export const ROOF_RECESS = 40;

export interface RoofWindowFrame {
  readonly roof: Roof;
  readonly geo: RoofGeometry;
  readonly edge: EdgeLine;
  readonly plane: RoofPlane;
  readonly origin: Vec3;
  readonly u: Vec3;
  readonly v: Vec3;
  readonly n: Vec3;
  readonly sin: number;
  readonly cos: number;
  /** Hranice vrstev kolmo k referenční rovině (mm, roofLayerOffsets). */
  readonly offsets: readonly number[];
  /** Horní líc nosné vrstvy (krokví) – spodní líc je 0. */
  readonly coreTop: number;
  /** Horní a spodní líc rámu (odsazení w). */
  readonly wTop: number;
  readonly w0: number;
  /** Spára mezi stavebním otvorem a rámem (mm). */
  readonly joint: number;
}

const add3 = (a: Vec3, b: Vec3, k: number): Vec3 => ({
  x: a.x + b.x * k,
  y: a.y + b.y * k,
  z: a.z + b.z * k,
});

/** Bod v souřadnicích roviny okna. */
export const roofPoint = (f: RoofWindowFrame, s: number, t: number, w: number): Vec3 =>
  add3(add3(add3(f.origin, f.u, s), f.v, t), f.n, w);

/** Typ výplně střešního okna (typ okna se sekcí roof), nebo undefined. */
export function roofWindowType(model: Model, o: SlabOpening): WindowType | undefined {
  const t = o.fill ? model.windowTypes[o.fill.typeId] : undefined;
  return t?.roof ? t : undefined;
}

/** Souřadnice roviny `edge` střechy `roofId` (null = střecha nebo rovina chybí, štít). */
export function roofFrameAt(
  model: Model,
  roofId: Id,
  edge: number,
  type?: WindowType,
): RoofWindowFrame | null {
  const roof = findRoof(model, roofId);
  if (!roof) return null;
  const geo = roofGeometry(model, roof);
  const e = geo.edges[edge];
  const plane = geo.planes.find((p) => p.edge === edge);
  if (!e || !plane || e.tan <= 0) return null;
  const a = Math.atan(e.tan);
  const [sin, cos] = [Math.sin(a), Math.cos(a)];
  const layers = roofLayers(model, roof);
  const offsets = roofLayerOffsets(layers);
  const core = Math.max(
    0,
    layers.findIndex((l) => l.function === 'core'),
  );
  const depth = type?.frame.depth ?? ROOF_OPENING_DEPTH;
  // Osazení (Rozhodl Code 49, technický list): spodní líc rámu o `seat` pod horním lícem latí (= spodní líc
  // krytiny, nejvyšší vrstvy skladby); zapuštěná montáž o ROOF_RECESS níž.
  const battenTop = offsets.at(-2) ?? offsets.at(-1) ?? 0;
  const recess = type?.roof?.mount === 'recessed' ? ROOF_RECESS : 0;
  const w0 = battenTop - (type?.roof?.seat ?? ROOF_SEAT) - recess;
  const wTop = w0 + depth;
  return {
    roof,
    geo,
    edge: e,
    plane,
    origin: { x: e.a.x, y: e.a.y, z: geo.refZ + e.lift },
    u: { x: e.d.x, y: e.d.y, z: 0 },
    v: { x: e.n.x * cos, y: e.n.y * cos, z: sin },
    n: { x: -e.n.x * sin, y: -e.n.y * sin, z: cos },
    sin,
    cos,
    offsets,
    coreTop: offsets[core + 1] ?? 0,
    wTop,
    w0,
    joint: type?.joint ?? 0,
  };
}

/** Souřadnice roviny otvoru kolmo ke střeše (null = otvor není kolmý nebo hostitel chybí). */
export function roofWindowFrame(model: Model, o: SlabOpening): RoofWindowFrame | null {
  const p = o.roofPlace;
  const roofId = o.hostIds[0];
  return p && roofId ? roofFrameAt(model, roofId, p.edge, roofWindowType(model, o)) : null;
}

const levelOf = (model: Model, storeyId: Id) => model.storeys[storeyId]?.elevation ?? 0;

/** Výška spodní hrany rámu nad podlažím pro polohu t (spodní hrana stavebního otvoru). */
export const sillFromT = (model: Model, f: RoofWindowFrame, storeyId: Id, t: number): number =>
  roofPoint(f, 0, t + f.joint, f.w0).z - levelOf(model, storeyId);

/** Poloha t pro výšku spodní hrany rámu nad podlažím. */
export function tFromSill(model: Model, f: RoofWindowFrame, storeyId: Id, sill: number): number {
  const z0 = roofPoint(f, 0, 0, f.w0).z;
  return (sill + levelOf(model, storeyId) - z0) / f.sin - f.joint;
}

/** Poloha po přepočtu: ukotvení „výška“ dopočítá t, ukotvení „půdorys“ dopočítá SH. */
export function settlePlace(
  model: Model,
  f: RoofWindowFrame,
  storeyId: Id,
  p: RoofOpeningPlace,
): RoofOpeningPlace {
  return p.anchor === 'height'
    ? { ...p, t: tFromSill(model, f, storeyId, p.sill) }
    : { ...p, sill: sillFromT(model, f, storeyId, p.t) };
}

/** Rohy stavebního otvoru v odsazení w (proti směru hodin při pohledu shora). */
export function openingCorners(f: RoofWindowFrame, p: RoofOpeningPlace, w: number): Vec3[] {
  const [s0, s1] = [p.s - p.width / 2, p.s + p.width / 2];
  const [t0, t1] = [p.t, p.t + p.height];
  return [roofPoint(f, s0, t0, w), roofPoint(f, s1, t0, w), roofPoint(f, s1, t1, w), roofPoint(f, s0, t1, w)];
}
