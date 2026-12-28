// Plochy prvku s povrchovou šrafou (navrh-povrchove-srafy 4.4, 4.5, 6.1; P5): logický klíč (základ 14),
// rovina v prostoru s osami (u, v), oblast plochy v (u, v), materiál krajní vrstvy, přetření a ruční ukotvení.
// Bod (u, v) = (0, 0) je automatický počátek: líc stěny levý dolní roh (zleva při pohledu na líc), horní líc
// desky začátek nejdelší hrany obrysu, rovina střechy začátek okapu. Jeden zdroj pro dotazy, příkazy surface.*
// a kresbu (pohled, půdorys, 3D).
import type { Vec3 } from '../covering/frame.ts';
import { clipRect, difference, polygonsArea, unionAll, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { add, dot, leftNormal, norm, sub } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Element, Model } from '../model/types.ts';
import { elementLayers } from '../model/layers.ts';
import { openingFootprint } from '../opening/footprint.ts';
import { openingLevels, openingsOf } from '../opening/geometry.ts';
import { openingOutline } from '../opening/outline.ts';
import { roofHoles } from '../roof/holes.ts';
import type { Roof } from '../roof/types.ts';
import type { SectionFrame } from '../section/frame.ts';
import { roofPlaneBases } from '../section/surface-faces.ts';
import { slabLayers } from '../slab-roof/layers.ts';
import { slabOpeningsOf } from '../slab-opening/geometry.ts';
import { slabLevels } from '../slab/geometry.ts';
import type { Slab } from '../slab/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { wallLayerPrisms } from '../wall-roof/attach.ts';
import { prismCut } from '../wall-roof/section.ts';
import { modelAtLevel, wallAtBand } from '../wall/band-model.ts';
import { wallGeometry } from '../wall/geometry.ts';
import { wallSection } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { longestEdge } from './anchor.ts';
import type { PatternPlace } from './lines.ts';
import type { SurfacePattern } from './material.ts';
import type { SurfaceOverride } from './override.ts';

export interface ElementFace {
  readonly key: string;
  /** Materiál krajní vrstvy skladby (bez přetření). */
  readonly layerMaterialId: Id | null;
  /** Platný povrch: přetření, jinak výchozí povrch materiálu vrstvy (navrh-povrchove-srafy 4.5). */
  readonly appearanceId: string | null;
  readonly painted: boolean;
  /** Automatický počátek v prostoru a osy roviny (normála ven z prvku). */
  readonly origin: Vec3;
  readonly eu: Vec3;
  readonly ev: Vec3;
  readonly n: Vec3;
  /** Plocha v (u, v) – bez otvorů. */
  readonly region: readonly PlanePolygon[];
  /**
   * Silueta prvku v pohledu obsahuje i jiné plochy (u střechy čelo a podhled) – vzor se ořízne obrysem
   * plochy. Líc stěny je v pohledu přímo silueta (otvory i zakrytí už odečte pohled).
   */
  readonly clipInView: boolean;
  readonly override: SurfaceOverride | null;
}

const v3 = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
const flat = (p: Vec2, z = 0): Vec3 => v3(p.x, p.y, z);
const rect = (u0: number, v0: number, u1: number, v1: number): Vec2[] => [
  { x: u0, y: v0 },
  { x: u1, y: v0 },
  { x: u1, y: v1 },
  { x: u0, y: v1 },
];

type Draft = Omit<ElementFace, 'appearanceId' | 'painted' | 'override'>;

/** Úsek stěny s jednou skladbou: model a stěna v jeho úrovni, obrysy a výšky. */
interface FaceBand {
  readonly model: Model;
  readonly wall: Wall;
  readonly outlines: readonly (readonly Vec2[])[];
  readonly bottom: number;
  readonly top: number;
  /** Spodek stěny a vršek mimo střechu (hranoly připojené stěny). */
  readonly roofed: { readonly bottom: number; readonly flatTop: number };
}

/** Přímka líce jako rám řezu: u po líci, pohled do stěny. */
const faceFrame = (origin: Vec2, right: Vec2, out: Vec2, length: number): SectionFrame => ({
  origin,
  right,
  look: { x: -out.x, y: -out.y },
  length,
  depth: 0,
  parts: [{ u0: 0, u1: length, d0: 0 }],
});

/** Líc stěny v jednom pásu; počátek (u, v) je společný celé stěně (`umin`, spodek stěny). */
function wallSide(b: FaceBand, key: 'ref' | 'opp', all: FaceBand, z0: number): Draft | null {
  const { model, wall } = b;
  if (wall.path.kind !== 'line') return null;
  const { layers } = wallSection(model, wall);
  const [first, last] = [layers[0], layers[layers.length - 1]];
  if (!first || !last) return null;
  const left = leftNormal(norm(sub(wall.path.end, wall.path.start)));
  // Vlevo od směru kreslení je strana s větším odsazením (jako wallViewFace).
  const refOnLeft = first.from > last.to;
  const out = (key === 'ref') === refOnLeft ? left : { x: -left.x, y: -left.y };
  const eu = { x: -out.y, y: out.x };
  const pts = b.outlines.flat();
  const us = pts.map((p) => dot(p, eu));
  const umin = Math.min(...all.outlines.flat().map((p) => dot(p, eu)));
  const holes = openingsOf(model, wall.id).flatMap((o) => {
    const fu = openingFootprint(model, o, wall, 0).map((p) => dot(p, eu) - umin);
    const lv = openingLevels(model, o, wall);
    const [u0, u1] = [Math.min(...fu), Math.max(...fu)];
    // Osa u jde na jedné straně stěny proti směru kreslení: tvar otvoru se překlopí.
    const along = dot(eu, sub(wall.path.end, wall.path.start)) > 0;
    return [
      openingOutline(model, o).map((p) => ({ x: along ? u0 + p.x : u1 - p.x, y: lv.bottom - z0 + p.y })),
    ];
  });
  const zone = rect(Math.min(...us) - umin, b.bottom - z0, Math.max(...us) - umin, b.top - z0);
  const layerMaterialId = (key === 'ref' ? first : last).layer.materialId;
  const origin = v3(eu.x * umin, eu.y * umin, z0);
  // Rovina líce: nejvzdálenější bod obrysu ve směru normály.
  const d = Math.max(...pts.map((p) => dot(p, out)));
  const shift = d - dot(origin, out);
  // Stěna připojená ke střeše končí pod ní: líc je řez jejími hranoly těsně za lícem (fronta PS-3).
  const prisms = wallLayerPrisms(model, wall, b.outlines, b.roofed.bottom, b.roofed.flatTop);
  const behind = add(origin, { x: out.x * (shift - 1), y: out.y * (shift - 1) });
  const cut = prisms && prismCut(prisms, faceFrame(behind, eu, out, Math.max(...us) - umin));
  const under = cut?.map((q) => ({ outer: q.outer.map((p) => ({ x: p.x, y: p.y - z0 })), holes: [] }));
  const region = difference(under ? clipRect(under, zone) : [{ outer: zone, holes: [] }], holes);
  return {
    key,
    layerMaterialId,
    clipInView: b !== all,
    origin: v3(origin.x + out.x * shift, origin.y + out.y * shift, origin.z),
    eu: flat(eu),
    ev: v3(0, 0, 1),
    n: flat(out),
    region,
  };
}

const sameFace = (a: Draft, b: Draft) =>
  a.layerMaterialId === b.layerMaterialId &&
  Math.abs((a.origin.x - b.origin.x) * a.n.x + (a.origin.y - b.origin.y) * a.n.y) < 0.5;

/**
 * Líce stěny. Více výškových pásů: nejvyšší má klíč `ref` / `opp`, nižší `ref:<pás>`; pás se stejným materiálem
 * v téže rovině patří k líci nad sebou (jedna omítka přes sokl i stěnu se přetře najednou).
 */
function wallFaces(model: Model, wall: Wall): Draft[] {
  const h = wallHeight(model, wall);
  const { outlines } = wallGeometry(model, wall);
  const roofed = { bottom: h.bottom, flatTop: h.flatTop };
  const all: FaceBand = { model, wall, outlines, bottom: h.bottom, top: h.top, roofed };
  const bands =
    h.bands.length < 2
      ? [all]
      : h.bands.map((b, i): FaceBand => {
          const at = modelAtLevel(model, (b.bottom + b.top) / 2);
          const w = wallAtBand(model, wall, i);
          return {
            model: at,
            wall: w,
            outlines: wallGeometry(at, w).outlines,
            bottom: b.bottom,
            top: b.top,
            roofed,
          };
        });
  return (['ref', 'opp'] as const).flatMap((key) => {
    const out: Draft[] = [];
    for (let i = bands.length - 1; i >= 0; i--) {
      const d = wallSide(bands[i] as FaceBand, key, all, h.bottom);
      const above = out.at(-1);
      if (!d) continue;
      if (above && sameFace(above, d))
        out[out.length - 1] = { ...above, region: unionAll(above.region, d.region) };
      else out.push(above ? { ...d, key: `${key}:${i}` } : d);
    }
    return out;
  });
}

function slabTop(model: Model, s: Slab): Draft {
  const a = longestEdge(s.outline);
  const rad = (a.angle * Math.PI) / 180;
  const eu = { x: Math.cos(rad), y: Math.sin(rad) };
  const ev = leftNormal(eu);
  const to = (p: Vec2): Vec2 => ({ x: dot(sub(p, a.origin), eu), y: dot(sub(p, a.origin), ev) });
  const layers = slabLayers(model, s);
  return {
    key: 'top',
    layerMaterialId: layers[layers.length - 1]?.materialId ?? null,
    clipInView: true,
    origin: flat(a.origin, slabLevels(model, s).top),
    eu: flat(eu),
    ev: flat(ev),
    n: v3(0, 0, 1),
    region: difference(
      [{ outer: s.outline.map(to), holes: [] }],
      [...(s.holes ?? []), ...slabOpeningsOf(model, s.id).map((o) => o.outline)].map((h) => h.map(to)),
    ),
  };
}

function roofPlanes(model: Model, roof: Roof): Draft[] {
  const holes = roofHoles(model, roof.id);
  return roofPlaneBases(model, roof).map((r) => {
    // Půdorys → rovina: u podél okapu, v po spádu (vodorovný průmět osy v je zkrácený o n.z).
    const ev2 = { x: r.ev.x, y: r.ev.y };
    const k = ev2.x * ev2.x + ev2.y * ev2.y;
    // Svislá rovina (n.z = 0) nemá průmět – otvory se do ní nepřevádějí (kontrola P5: dělení nulou).
    const vertical = k < 1e-9;
    const to = (q: Vec2): Vec2 => {
      const p = { x: q.x - r.origin.x, y: q.y - r.origin.y };
      return { x: dot(p, r.eu), y: dot(p, ev2) / k };
    };
    return {
      key: `plane:${r.edge}`,
      layerMaterialId: r.materialId,
      clipInView: true,
      origin: r.origin,
      eu: flat(r.eu),
      ev: r.ev,
      n: r.normal,
      region: difference([{ outer: r.region, holes: [] }], vertical ? [] : holes.map((h) => h.map(to))),
    };
  });
}

function drafts(model: Model, el: Element): Draft[] {
  if (el.category === 'wall') return wallFaces(model, el);
  if (el.category === 'slab') return [slabTop(model, el)];
  if (el.category === 'roof') return roofPlanes(model, el);
  return [];
}

/** Plochy prvku s klíčem (stěna ref / opp, deska top, střecha plane:<i>); jiné prvky nemají žádnou. */
export function elementFaces(model: Model, el: Element): ElementFace[] {
  return drafts(model, el).map((f) => {
    const override = el.surfaces?.[f.key] ?? null;
    const paint = override?.appearanceId;
    const own = f.layerMaterialId ? model.materials[f.layerMaterialId]?.appearanceId : null;
    return { ...f, appearanceId: paint ?? own ?? null, painted: !!paint, override };
  });
}

/**
 * Může mít prvek povrchovou šrafu? Levná otázka před geometrií ploch: některá vrstva skladby nebo přetření
 * povrch (materiál s výchozím povrchem nebo přetření) (kontrola P1–P4: výkon kresby).
 */
export function mayHavePattern(model: Model, el: Element): boolean {
  if (Object.values(el.surfaces ?? {}).some((s) => s.appearanceId)) return true;
  return elementLayers(model, el).some((l) => !!model.materials[l.materialId]?.appearanceId);
}

/** Klíče ploch prvku (pro kontrolu parametrů příkazů). */
export const faceKeys = (model: Model, el: Element): string[] => elementFaces(model, el).map((f) => f.key);

/** Plocha v m² (oblast v u, v). */
export const faceArea = (f: ElementFace): number => polygonsArea([...f.region]) / 1e6;

/** Ukotvení vzoru v (u, v) plochy: automatický bod + ruční posun, natočení materiálu + ruční. */
export const facePlace = (f: ElementFace, pattern: Pick<SurfacePattern, 'angle'>): PatternPlace => ({
  origin: f.override?.origin ?? { x: 0, y: 0 },
  angle: pattern.angle + (f.override?.angle ?? 0),
});

/** Bod plochy (u, v) v prostoru. */
export const facePoint = (f: ElementFace, p: Vec2): Vec3 =>
  v3(
    f.origin.x + p.x * f.eu.x + p.y * f.ev.x,
    f.origin.y + p.x * f.eu.y + p.y * f.ev.y,
    f.origin.z + p.x * f.eu.z + p.y * f.ev.z,
  );

/** Oblast plochy oříznutá obdélníkem (u, v) – např. část pod rovinou řezu. */
export const faceClip = (f: ElementFace, r: readonly Vec2[]): PlanePolygon[] => clipRect([...f.region], r);
