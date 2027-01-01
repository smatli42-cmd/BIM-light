// Spodní líc střechy po rovinách (střechy S3): spodní plocha nejspodnější vrstvy skladby každé roviny
// (roof/solids.ts) jako mnohoúhelník v půdorysu + rovina z = a·x + b·y + c. Z něj se dořezávají stěny
// a počítá světlá výška podkroví. Jen výpočet, pamatuje se pro jeden stav modelu.
import { plainModel } from '../beam-box/plain.ts';
import { boxedUnderside } from '../beam-box/underside.ts';
import { differenceNear, planePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { builtModel } from '../wall/built-model.ts';
import type { Vec3 } from '../roof/skeleton.ts';
import { roofSolids, type RoofSolid } from '../roof/solids.ts';
import { roofClips } from '../slab-roof/roof-clip.ts';
import { openHoles } from './open-holes.ts';
import { allRoofs, findRoof } from '../roof/queries.ts';
import type { Roof } from '../roof/types.ts';
import { signedArea } from '../slab/geometry.ts';

/** Rovina z = a·x + b·y + c (mm). */
export interface ZPlane {
  readonly a: number;
  readonly b: number;
  readonly c: number;
}

export interface RoofFace extends ZPlane {
  readonly roofId: Id;
  /** Půdorys spodní plochy roviny (proti směru hodin). */
  readonly polygon: readonly Vec2[];
}

export const zAt = (p: ZPlane, q: Vec2): number => p.a * q.x + p.b * q.y + p.c;
/** Kolikrát je svislá míra delší než kolmá. */
export const steepOf = (p: ZPlane): number => Math.hypot(1, p.a, p.b);
export const flatPlane = (z: number): ZPlane => ({ a: 0, b: 0, c: z });

/** Normála menší než tohle (mm², dvojnásobek plochy) je jen zaokrouhlení: plocha se stáhla do čáry nebo bodu. */
const COLLAPSED = 1e-3;

/** Rovina mnohoúhelníku v prostoru (Newellova normála); svislá plocha a plocha stažená do čáry → null. */
export function planeOf(pts: readonly Vec3[]): ZPlane | null {
  let nx = 0;
  let ny = 0;
  let nz = 0;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length] as Vec3;
    nx += (p.y - q.y) * (p.z + q.z);
    ny += (p.z - q.z) * (p.x + q.x);
    nz += (p.x - q.x) * (p.y + q.y);
  });
  const size = Math.hypot(nx, ny, nz);
  if (size < COLLAPSED || Math.abs(nz) < 1e-9 * size) return null;
  const n = pts.length;
  const m = pts.reduce((s, p) => ({ x: s.x + p.x / n, y: s.y + p.y / n, z: s.z + p.z / n }), {
    x: 0,
    y: 0,
    z: 0,
  });
  const a = -nx / nz;
  const b = -ny / nz;
  return { a, b, c: m.z - a * m.x - b * m.y };
}

/**
 * Spodní rovina tělesa vrstvy. Ořez stropem může z vrstvy nechat klín, jehož spodní plocha se stáhla do čáry; líce
 * vrstvy jsou rovnoběžné, takže sklon dá horní plocha a výšku ta čára.
 */
function bottomPlane(s: Pick<RoofSolid, 'bottom' | 'top'>): ZPlane | null {
  const own = planeOf(s.bottom);
  const [top, p] = [own ? null : planeOf(s.top), s.bottom[0]];
  return top && p ? { ...top, c: p.z - top.a * p.x - top.b * p.y } : own;
}

/** Plocha s půdorysem `ring` a rovinou `plane` (svislá nebo prázdná → null). */
function faceOf(roofId: Id, plane: ZPlane | null, ring: readonly Vec2[]): RoofFace | null {
  const polygon = ring.map((p) => ({ x: p.x, y: p.y }));
  if (!plane || Math.abs(signedArea(polygon)) < 1) return null;
  return { roofId, polygon: signedArea(polygon) < 0 ? polygon.reverse() : polygon, ...plane };
}

const near = (p: Vec2, q: Vec2) => Math.hypot(p.x - q.x, p.y - q.y) < 0.1;

/** Stejný obrys bod po bodu (na 0,1 mm). */
const sameRing = (a: readonly Vec2[], b: readonly Vec2[]): boolean =>
  a.length === b.length && a.every((p, i) => near(p, b[i] as Vec2));

/** Obrys bez zdvojených bodů a hrotů nulové šířky (pokosy vrstev se na nároží liší o zlomky mm). */
function tidy(ring: readonly Vec2[]): Vec2[] {
  const flat = (p: Vec2, i: number, r: readonly Vec2[]) =>
    Math.abs(signedArea([r.at(i - 1) as Vec2, p, r[(i + 1) % r.length] as Vec2])) < 1;
  let out = [...ring];
  for (let i = out.findIndex(flat); i >= 0 && out.length > 3; i = out.findIndex(flat))
    out = out.filter((_, j) => j !== i);
  return out;
}

/**
 * Spodní líc střechy s napojeným stropem (slab-roof/): společné vrstvy končí v pokosu se stropem a nad ním
 * pokračují jen horní vrstvy, takže spodní líc je v každém místě ta nejnižší vrstva, která tam je. Štít tak
 * dojde nad stropem ke krytině a nezůstane uťatý u podhledu (fronta-nalezu-2 DP-4).
 */
function lowestFaces(solids: readonly RoofSolid[], roofId: Id): RoofFace[] {
  const out: RoofFace[] = [];
  for (const edge of new Set(solids.map((s) => s.plane))) {
    const covered: Vec2[][] = [];
    const layers = solids.filter((s) => s.plane === edge).sort((a, b) => a.layer - b.layer);
    for (const s of layers)
      // Pokos je šikmý: mezi spodní a horní hranou vrstvy platí dál její spodní rovina.
      for (const ring of [s.bottom, s.top]) {
        // Vrstvy nad pokosem mají stejný obrys (až na zaokrouhlení) – pod nimi už nic volného není.
        if (covered.some((c) => sameRing(c, ring))) continue;
        // Po jednom: u mnoha kusů se společnými hranami najednou vrátí knihovna i kus, který je odečtený.
        const free = covered.reduce((left, c) => differenceNear(left, [c]), planePolygon(ring));
        // Výřez uprostřed plochy (schodiště) je díra: bez rozdělení by v něm platila i tahle vyšší vrstva.
        out.push(
          ...free.flatMap(openHoles).flatMap((p) => faceOf(roofId, bottomPlane(s), tidy(p.outer)) ?? []),
        );
        covered.push(ring.map((p) => ({ x: p.x, y: p.y })));
      }
  }
  return out;
}

/** Podle stavby (built-model.ts, fronta 20-1): kóta ani nábytek líc střechy nemění. */
const cache = new WeakMap<Model, Map<string, RoofFace[]>>();

/** Líc střechy po rovinách: spodní líc vrstvy `at` (výchozí nejspodnější), nebo horní líc nejvyšší vrstvy. */
function roofFaces(given: Model, roof: Roof, side: 'bottom' | 'top', at = 0, boxes = true): RoofFace[] {
  const model = builtModel(given);
  let byRoof = cache.get(model);
  if (!byRoof) cache.set(model, (byRoof = new Map()));
  const key = `${roof.id}/${side}/${at}/${boxes}`;
  const hit = byRoof.get(key);
  if (hit) return hit;
  // Líc střechy bez výřezů pro kaslíky; ty mu dají rovné plochy (beam-box/underside.ts).
  const solids = roofSolids(plainModel(model), roof);
  const layer = side === 'bottom' ? at : Math.max(0, ...solids.map((x) => x.layer));
  const raw =
    side === 'bottom' && roofClips(model, roof.id).length
      ? lowestFaces(
          solids.filter((x) => x.layer >= layer),
          roof.id,
        )
      : solids
          .filter((x) => x.layer === layer)
          .flatMap((s) => faceOf(roof.id, planeOf(s[side]), s[side]) ?? []);
  const out = side === 'bottom' && at === 0 ? boxedUnderside(model, roof.id, raw, boxes) : raw;
  byRoof.set(key, out);
  return out;
}

/** Spodní líc střechy po rovinách (mnohoúhelníky se v půdorysu nepřekrývají). */
export const roofUnderside = (model: Model, roof: Roof): RoofFace[] => roofFaces(model, roof, 'bottom');

/** Spodní líc pro stěny: dna kaslíků v něm nejsou, stěna má pro ně otvor (beam-box/underside.ts, `boxGaps`). */
export const roofUndersideForWalls = (model: Model, roof: Roof): RoofFace[] =>
  roofFaces(model, roof, 'bottom', 0, false);

/**
 * Spodní líc vrstvy `layer` (napojení obvodové stěny – roof-overhang/walls.ts: vrstvy pod ní končí na
 * vnitřním líci stěny, stěna dojde až k ní).
 */
export const roofLayerUnderside = (model: Model, roof: Roof, layer: number): RoofFace[] =>
  roofFaces(model, roof, 'bottom', layer);

/** Horní líc střechy po rovinách (spodek stěny vikýře, Revit „Attach Base“). */
export const roofTopside = (model: Model, roof: Roof): RoofFace[] => roofFaces(model, roof, 'top');

/** Horní líc střechy podle id (neznámá střecha = žádné plochy). */
export const roofTopsideOf = (model: Model, roofId: Id): RoofFace[] => {
  const r = findRoof(model, roofId);
  return r ? roofTopside(model, r) : [];
};

/** Spodní líc střechy podle id (neznámá střecha = žádné plochy). */
export const roofUndersideOf = (model: Model, roofId: Id): RoofFace[] => {
  const r = findRoof(model, roofId);
  return r ? roofUnderside(model, r) : [];
};

/** Spodní líc všech střech budovy daného podlaží. */
export function buildingUnderside(model: Model, storeyId: Id): RoofFace[] {
  const b = model.storeys[storeyId]?.buildingId;
  return allRoofs(model)
    .filter((r) => r.variant.kind === 'main' && model.storeys[r.storeyId]?.buildingId === b)
    .flatMap((r) => roofUnderside(model, r));
}
