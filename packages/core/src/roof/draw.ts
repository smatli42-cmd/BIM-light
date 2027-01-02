// Kresba střechy v půdorysu (rozhodnutí 11, S1; české zvyklosti): část střechy nad rovinou řezu čárkovaně
// (okap, štít, hřeben, nároží, úžlabí), část pod rovinou řezu (pohled dolů v podkroví) plnou čarou pohledu
// a průsečík střechy s rovinou řezu (horní a spodní líc skladby) perem řezu. Pero, barva a typ čáry jen
// z funkce grafiky (základ 11): položky roof.above, roof.below a roof.cut.
import { dot, type Vec2 } from '../geometry/index.ts';
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { elementFacts } from '../style/conditions.ts';
import { cutGraphics, resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import { categoryState } from '../view/effective.ts';
import type { View } from '../view/types.ts';
import type { EdgeLine } from './edge-lines.ts';
import { classifyLines, type RoofLineKind } from './lines.ts';
import type { OverlapPair } from './overlap-cut.ts';
import { endedAreas, endedLines, overlapPairs } from './overlap-zones.ts';
import { roofSolids } from './solids.ts';
import { roofHoles } from './holes.ts';
import { roofWindowHoles } from '../roof-window/cut.ts';
import { insideRoof } from './hole-plan.ts';
import { outsideHole, roofHoleRims } from './hole-rims.ts';
import type { Vec3 } from '../covering/frame.ts';
import { roofGeometry, type RoofGeometry, type RoofPlane } from './planes.ts';
import { allRoofs, roofLayerOffsets, roofLayers } from './queries.ts';
import type { Roof } from './types.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import { roofEdgeSolids } from '../roof-edge/profiles.ts';
import { profileOutlines } from '../roof-edge/plan.ts';

const ROLE: Record<RoofLineKind, string> = {
  eave: 'okap',
  gable: 'štít',
  ridge: 'hřeben',
  hip: 'nároží',
  valley: 'úžlabí',
};

const lerp = (a: Vec2, b: Vec2, t: number): Vec2 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** Rozdělí hranu horního líce na část pod rovinou řezu (vidět shora) a nad ní (čárkovaně). */
function split(a: Vec3, b: Vec3, cut: number): [Vec2, Vec2, boolean][] {
  const ts = [0, 1];
  if ((a.z - cut) * (b.z - cut) < 0) ts.push((cut - a.z) / (b.z - a.z));
  ts.sort((x, y) => x - y);
  const out: [Vec2, Vec2, boolean][] = [];
  for (let i = 0; i + 1 < ts.length; i++) {
    const [t0, t1] = [ts[i] as number, ts[i + 1] as number];
    if (t1 - t0 < 1e-9) continue;
    const z = a.z + (b.z - a.z) * ((t0 + t1) / 2);
    out.push([lerp(a, b, t0), lerp(a, b, t1), z > cut]);
  }
  return out;
}

/** Průsečík roviny p (odsazené o d) s výškou z uvnitř obrysu plochy `poly` (úseky přímky). */
function contour(geo: RoofGeometry, p: RoofPlane, poly: readonly Vec2[], z: number): [Vec2, Vec2][] {
  const e = geo.edges[p.edge] as EdgeLine;
  const k = e.c + (z - geo.refZ) / e.tan;
  const ts: number[] = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length] as Vec2;
    const sa = dot(e.n, a) - k;
    const sb = dot(e.n, b) - k;
    if (sa > 0 === sb > 0) return;
    ts.push(dot(lerp(a, b, sa / (sa - sb)), e.d));
  });
  ts.sort((x, y) => x - y);
  const at = (s: number): Vec2 => ({ x: e.n.x * k + e.d.x * s, y: e.n.y * k + e.d.y * s });
  const out: [Vec2, Vec2][] = [];
  for (let i = 0; i + 1 < ts.length; i += 2) out.push([at(ts[i] as number), at(ts[i + 1] as number)]);
  return out;
}

/**
 * Půdorys kreslí plochy vrstev (stejná tělesa jako 3D a řez, solids.ts): hrany horního líce (okap, nároží,
 * hřeben…) – pod rovinou řezu plně, nad ní čárkovaně; průsečík horního líce s rovinou řezu na ploše horního
 * líce a spodního líce na ploše spodního líce. Sousední roviny mají v každé vrstvě společné hrany, takže
 * se čáry v rozích potkají.
 */
export function drawRoof(model: Model, roof: Roof, cutPlane: number, gx: ElementGraphics): Primitive[] {
  if (!gx.effect.visible) return [];
  const geo = roofGeometry(model, roof);
  const offsets = roofLayerOffsets(roofLayers(model, roof));
  const solids = roofSolids(model, roof, geo);
  const last = Math.max(0, ...solids.map((s) => s.layer));
  const surface = (p: RoofPlane, layer: number, side: 'top' | 'bottom') =>
    solids.find((s) => s.plane === p.edge && s.layer === layer)?.[side] ?? p.polygon;
  // Spodní líc rozdělí napojený strop: nad ním společné vrstvy nejsou, vedle něj ano (slab-roof/roof-clip.ts).
  const lower = (p: RoofPlane) => {
    const own = solids.filter((s) => s.plane === p.edge && s.layer === 0).map((s) => s.bottom);
    return own.length ? own : [p.polygon];
  };
  const cut = (model.storeys[roof.storeyId]?.elevation ?? 0) + cutPlane;
  const line = (a: Vec2, b: Vec2, s: Stroke, role: string): Primitive => ({
    kind: 'line',
    points: [a, b],
    closed: false,
    stroke: s,
    source: { elementId: roof.id, role },
  });
  const [over, under] = [gx.item('roof.above'), gx.item('roof.below')];
  /** Viditelná hrana střechy: část nad rovinou řezu a pod ní; vypnutá položka nekreslí nic. */
  const seen = (a: Vec2, b: Vec2, above: boolean, role: string): Primitive[] => {
    const item = above ? over : under;
    return item ? [line(a, b, item.stroke, role)] : [];
  };
  const cutStroke = cutGraphics(gx).item('roof.cut')?.stroke;
  const top = geo.planes.map((p) => ({ ...p, polygon: surface(p, last, 'top') }));
  const holes = [...roofHoles(model, roof.id), ...roofWindowHoles(model, roof.id)];
  const out: Primitive[] = [];
  const pairs = overlapPairs(model, roof, geo);
  for (const [a0, b0, role] of topEdges(geo, top, pairs))
    for (const [a, b, above] of split(a0, b0, cut)) out.push(...seen(a, b, above, role));
  for (const p of cutStroke ? geo.planes : []) {
    const sec = 1 / p.normal.z;
    const gone = [...holes, ...endedAreas(pairs, p.edge, surface(p, last, 'top'))];
    const faces: [readonly Vec2[], number][] = [
      [surface(p, last, 'top'), offsets.at(-1) ?? 0],
      ...lower(p).map((poly): [readonly Vec2[], number] => [poly, offsets[0] ?? 0]),
    ];
    for (const [poly, d] of faces)
      for (const [a0, b0] of contour(geo, p, poly, cut - d * sec))
        for (const [a, b] of outside(a0, b0, gone))
          out.push(line(a, b, cutStroke as Stroke, 'střecha v řezu'));
  }
  // Čelní prkno a žlab (STAV-strechy P3): obrys shora položkami hran střechy.
  // Čelo dutého okapu půdorys nemění (navrh-podkrovi-detaily 3): obrys má jen prkno, které zapíná typ.
  const boards = model.roofTypes[roof.typeId]?.edgeProfiles?.fascia?.edges;
  const own = (edge: string) => boards === 'eave-gable' || (boards === 'eave' && edge === 'eave');
  const profiles = roofEdgeSolids(model, roof, geo).filter((s) => s.profile !== 'fascia' || own(s.edge));
  for (const o of profileOutlines(profiles))
    for (const [p, q, above] of split(o.a, o.b, cut)) out.push(...seen(p, q, above, o.role));
  // Otvor ve střeše (vikýř, komín): obrys na horním líci, jen po okraj střechy – pod rovinou řezu plně, nad ní čárkovaně.
  const surfaces = top.map((p) => p.polygon);
  for (const rim of roofHoleRims(model, roof, geo))
    rim.top.forEach((a, i) => {
      const b = rim.top[(i + 1) % rim.top.length] as Vec3;
      for (const [c, d] of insideRoof(a, b, surfaces))
        for (const [p, q, above] of split(c, d, cut)) out.push(...seen(p, q, above, 'otvor ve střeše'));
    });
  return out;
}

/** Hrany horního líce; přesah, který nad nižší střechou skončil (R2812-7), má místo svých hran okraj, kde končí. */
function topEdges(
  geo: RoofGeometry,
  top: readonly RoofPlane[],
  pairs: readonly OverlapPair[],
): [Vec3, Vec3, string][] {
  const lines = endedLines(pairs, classifyLines(top, geo.edges, geo)).filter((l) => !l.abut);
  const rims = top.flatMap((p) => innerSides(endedAreas(pairs, p.edge, p.polygon), p.polygon));
  return [
    ...lines.map((l): [Vec3, Vec3, string] => [l.a, l.b, ROLE[l.kind]]),
    ...rims.map(([a, b]): [Vec3, Vec3, string] => [a, b, 'konec přesahu']),
  ];
}

/** Strany ploch, které neleží na obrysu roviny. */
function innerSides(areas: readonly Vec3[][], outline: readonly Vec3[]): [Vec3, Vec3][] {
  const on = (p: Vec2, a: Vec2, b: Vec2) =>
    Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) < Math.hypot(b.x - a.x, b.y - a.y);
  return areas.flatMap((ring) =>
    ring.flatMap((p, i): [Vec3, Vec3][] => {
      const q = ring[(i + 1) % ring.length] as Vec3;
      const rim = outline.some((a, k) => {
        const b = outline[(k + 1) % outline.length] as Vec3;
        return on(p, a, b) && on(q, a, b);
      });
      return rim || Math.hypot(q.x - p.x, q.y - p.y) < 1 ? [] : [[p, q]];
    }),
  );
}

/** Části úsečky mimo všechny otvory. */
function outside(a: Vec2, b: Vec2, holes: readonly (readonly Vec2[])[]): [Vec2, Vec2][] {
  let parts: [Vec2, Vec2][] = [[a, b]];
  for (const h of holes) parts = parts.flatMap(([p, q]) => outsideHole(p, q, h));
  return parts;
}

/** Střechy podlaží pohledu (hlavní model, viditelná vrstva Střechy, funkce grafiky). */
export function drawRoofs(model: Model, view: View, log?: SkipLog): Primitive[] {
  if (!categoryState(model.display, view, 'roof').visible) return [];
  return allRoofs(model)
    .filter((r) => r.storeyId === view.storeyId && r.variant.kind === 'main')
    .flatMap(
      each(log, 'roof', (r) =>
        drawRoof(model, r, view.cutPlane, resolveGraphics(model.display, view, elementFacts(model, r))),
      ),
    );
}
