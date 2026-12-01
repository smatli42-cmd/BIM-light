// Napojení střechy vikýře na hlavní střechu ve zlomu (Join Roof, hlášení uživatele 2026-12-01 – obrázek
// uživatele „jak by to mělo vypadat“): střecha se ve zlomu zalomí jako jedna střecha.
// - vrstvy nad nosnou vrstvou (pojistná hydroizolace, kontralatě, latě, krytina) se spojí pokosem vrstva
//   na vrstvu (počítáno od horního líce nosné vrstvy) – krytina hlavní střechy pod vikýř nepokračuje,
// - nosná vrstva (krokve s izolací) vikýře leží na nosné vrstvě hlavní střechy – izolace je jedna plocha,
// - vrstvy pod nosnou (parozábrana, obklad) i nosná vrstva hlavní střechy končí svislou hranou otvoru tam, kde
//   spodní líc nosné vrstvy vikýře dosedne na horní líc nosné vrstvy hlavní střechy (horní výměna).
// Vikýř na hřeben (`joinRoof.under`): hrana se s protější rovinou za hřebenem spojí jako hřeben sedlové
// střechy – všechny vrstvy pokosem, vrstvy párované od horního líce (join-ridge.ts).
// Jen výpočet; čte ho solids.ts (tělesa vikýře i hlavní střechy), tedy 3D, řez, pohled, půdorys a IFC.
import type { Vec3 } from '../covering/frame.ts';
import type { Model } from '../model/types.ts';
import type { EdgeLine } from './edge-lines.ts';
import { roofGeometry, type RoofGeometry } from './planes.ts';
import { dot3, meetLine, planeThrough, verticalThrough, type Plane3 } from './plane3.ts';
import { roofLayerOffsets, roofLayers } from './queries.ts';
import type { Roof } from './types.ts';

interface Side {
  readonly geo: RoofGeometry;
  readonly plane: number;
  /** Odsazení spodního líce skladby, spodního a horního líce nosné vrstvy a horního líce skladby (mm kolmo). */
  readonly bottom: number;
  readonly core0: number;
  readonly core1: number;
  readonly top: number;
}

export interface RoofJoinPair {
  readonly main: Side;
  readonly dormer: Side;
  /** Svislá hrana otvoru (spodní líc nosné vrstvy vikýře na horním líci nosné vrstvy hlavní střechy). */
  readonly edge: Plane3;
  /** Napojení v hřebeni: rovina hlavní střechy pod vikýřem (main = protější rovina), jinak null (zlom). */
  readonly under: number | null;
}

function side(model: Model, roof: Roof, plane: number): Side | null {
  const geo = roofGeometry(model, roof);
  if (!geo.planes.some((p) => p.edge === plane)) return null;
  const layers = roofLayers(model, roof);
  const D = roofLayerOffsets(layers);
  const cores = layers.map((l, i) => (l.function === 'core' ? i : -1)).filter((i) => i >= 0);
  const top = D.at(-1) ?? 0;
  const first = cores[0];
  const last = cores.at(-1);
  const bottom = D[0] ?? 0;
  if (first === undefined || last === undefined)
    return { geo, plane, bottom, core0: bottom, core1: top, top };
  return { geo, plane, bottom, core0: D[first] ?? 0, core1: D[last + 1] ?? top, top };
}

/** Plocha roviny střechy v odsazení d (kolmo k rovině, mm). */
export function faceAt(s: Pick<Side, 'geo' | 'plane'>, d: number): Plane3 {
  const p = s.geo.planes.find((q) => q.edge === s.plane);
  const e = s.geo.edges[s.plane] as EdgeLine;
  const n = p?.normal ?? { x: 0, y: 0, z: 1 };
  return { n, k: dot3(n, { x: e.a.x, y: e.a.y, z: s.geo.refZ + e.lift }) + d };
}

/** Odpovídající odsazení vrstvy nad nosnou vrstvou na druhé střeše (od horního líce nosné vrstvy). */
const matched = (from: Side, to: Side, d: number) => Math.min(to.top, to.core1 + (d - from.core1));

/** Odpovídající odsazení na druhé střeše v hřebeni (vrstvy párované od horního líce). */
export const fromTop = (from: Side, to: Side, d: number) => Math.max(to.bottom, to.top - (from.top - d));

/** Dvojice střech napojené zlomem (střecha vikýře s `joinRoof`), nebo null. */
export function roofJoinPair(model: Model, roof: Roof): RoofJoinPair | null {
  const j = roof.joinRoof;
  const target = j ? model.elements[j.roofId] : undefined;
  if (!j || target?.category !== 'roof' || target.id === roof.id) return null;
  const main = side(model, target, j.plane);
  const dormer = side(model, roof, 0);
  if (!main || !dormer) return null;
  const edge = verticalThrough(faceAt(dormer, dormer.core0), faceAt(main, main.core1));
  return edge ? { main, dormer, edge, under: j.under ?? null } : null;
}

/** Rovina, kterou končí plocha střechy vikýře v odsazení d (spodní vrstvy svisle, nosná na nosné, horní pokosem). */
export function dormerBound(j: RoofJoinPair, d: number): Plane3 {
  if (j.under !== null) return faceAt(j.main, fromTop(j.dormer, j.main, d));
  if (d <= j.dormer.core0 + 1e-6) return j.edge;
  if (d <= j.dormer.core1 + 1e-6) return faceAt(j.main, j.main.core1);
  return faceAt(j.main, matched(j.dormer, j.main, d));
}

/**
 * Pokosová rovina vrstvy hlavní střechy mezi odsazeními a, b (nad nosnou vrstvou): přes průsečnice líců
 * vrstvy s odpovídajícími líci vrstvy vikýře. Normála míří ke straně, která zůstane (k hřebeni hlavní střechy).
 */
export function mainMiter(j: RoofJoinPair, a: number, b: number): Plane3 | null {
  const line = (d: number) => meetLine(faceAt(j.main, d), faceAt(j.dormer, matched(j.main, j.dormer, d)));
  const la = line(a);
  const lb = line(b);
  if (!la || !lb) return null;
  const plane = planeThrough(la.p, lb.p, la.dir);
  if (!plane) return null;
  const e = j.main.geo.edges[j.main.plane] as EdgeLine;
  // Bod na straně hřebene: od průsečnice dál do roviny hlavní střechy.
  const keep: Vec3 = { x: la.p.x + e.n.x * 5000, y: la.p.y + e.n.y * 5000, z: la.p.z + e.tan * 5000 };
  return dot3(plane.n, keep) >= plane.k ? plane : { n: neg(plane.n), k: -plane.k };
}

const neg = (v: Vec3): Vec3 => ({ x: -v.x, y: -v.y, z: -v.z });

/** Střechy vikýřů napojené na střechu `roof` (pro ořez jejích horních vrstev ve zlomu). */
export const joinedTo = (model: Model, roof: Roof): Roof[] =>
  Object.values(model.elements).filter(
    (e): e is Roof => e.category === 'roof' && e.joinRoof?.roofId === roof.id && e.id !== roof.id,
  );
