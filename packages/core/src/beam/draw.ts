// Kresba trámu v půdorysu (S4a, české zvyklosti jako u střechy a desky): část nad rovinou řezu čárkovaně,
// část pod ní plnou čarou pohledu, průřez rovinou řezu (sloupek, krokev procházející řezem) perem řezu se
// šrafou materiálu. Co se při které podrobnosti kreslí (kříž, šrafa, vyčernění oceli, osa) a jakou čarou, říká
// katalog položek `beam.*` (draw-items.ts); výplň a šrafa z funkce grafiky a materiálu (základy 11, 34).
import type { Vec3 } from '../covering/frame.ts';
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { elementFacts } from '../style/conditions.ts';
import { cutGraphics, resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import type { ResolvedEffect } from '../style/types.ts';
import { categoryState } from '../view/effective.ts';
import type { View } from '../view/types.ts';
import { materialHatch, type DrawLookup } from '../wall/draw-hatch.ts';
import { beamPartSolids, beamSection, beamSolid, clippedPoints, hull2, type BeamSolid } from './geometry.ts';
import { isSteelProfile } from './profile.ts';
import { union } from '../covering/polygon.ts';
import { allBeams } from './queries.ts';
import { hasCrossMark, isLevelMember, isTransverse, steelFill } from './csn.ts';
import type { Beam } from './types.ts';
import { beamTagPrims, tagLook, type TagPlace } from './tags.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';

const EPS = 1e-6;

/** Obrys části trámu pod (`below`) / nad rovinou výšky z v půdorysu a průřez v rovině. */
export function beamPlanParts(s: BeamSolid, z: number) {
  const below = clippedPoints(s, [(p: Vec3) => z - p.z]);
  const above = clippedPoints(s, [(p: Vec3) => p.z - z]);
  const flat = (ps: readonly Vec3[]): Vec2[] => hull2(ps.map((p) => ({ x: p.x, y: p.y })));
  return {
    below: flat(below),
    above: flat(above),
    cut: flat(below.filter((p) => Math.abs(p.z - z) < EPS)),
  };
}

/** Celý obrys trámu v půdorysu (výběr, úchopy). */
export const beamPlanOutline = (s: BeamSolid): Vec2[] =>
  hull2(s.faces.flat().map((p) => ({ x: p.x, y: p.y })));

function line(b: Beam, points: readonly Vec2[], closed: boolean, stroke: Stroke, role: string): Primitive {
  return { kind: 'line', points, closed, stroke, source: { elementId: b.id, role } };
}

const area = (poly: readonly Vec2[]): number =>
  Math.abs(poly.reduce((s, p, i) => s + cross2(p, poly[(i + 1) % poly.length] as Vec2), 0)) / 2;
const cross2 = (a: Vec2, b: Vec2) => a.x * b.y - a.y * b.x;
const sameArea = (a: readonly Vec2[], b: readonly Vec2[]) =>
  b.length >= 3 && Math.abs(area(a) - area(b)) <= 1e-3 * Math.max(area(a), 1);

/** Úhlopříčky průřezu (hrubá podrobnost – česká zvyklost pro řezané dřevo). */
export function sectionCross(poly: readonly Vec2[]): [Vec2, Vec2][] {
  if (poly.length !== 4) return [];
  return [
    [poly[0] as Vec2, poly[2] as Vec2],
    [poly[1] as Vec2, poly[3] as Vec2],
  ];
}

export function drawBeam(
  model: Model,
  b: Beam,
  cutPlane: number,
  gx: ElementGraphics,
  look: DrawLookup,
  wallFill: () => ResolvedEffect,
): Primitive[] {
  const g = gx.effect;
  if (!g.visible) return [];
  const s = beamSolid(model, b);
  const z = (model.storeys[b.storeyId]?.elevation ?? 0) + cutPlane;
  const parts = beamPlanParts(s, z);
  // Pohled shora: vodorovný prvek pero pohledu, šikmý tenké pero (praxe výkresů krovu, beam/csn.ts).
  const below = gx.item(isLevelMember(s.frame.a) ? 'beam.below' : 'beam.belowSloped');
  const above = gx.item('beam.above');
  const out: Primitive[] = [];
  // Obrys, který leží přesně na průřezu (svislý sloupek), se nekreslí – jen průřez.
  const show = (poly: readonly Vec2[]) => poly.length >= 3 && !sameArea(poly, parts.cut);
  if (above && show(parts.above)) out.push(line(b, parts.above, true, above.stroke, 'trám nad řezem'));
  if (below && show(parts.below)) out.push(line(b, parts.below, true, below.stroke, 'trám pod řezem'));
  const type = beamSection(model, b).type;
  const gc = cutGraphics(gx);
  if (parts.cut.length >= 3 && isSteelProfile(type?.profile)) {
    out.push(...steelPlanCut(model, b, z, gc, look));
  } else if (parts.cut.length >= 3) {
    const materialId = type?.materialId ?? '';
    const across = isTransverse(s.frame.a, { x: 0, y: 0, z: 1 });
    const marked = across && hasCrossMark(type, look.material(materialId));
    if (gc.item(marked ? 'beam.hatchCross' : 'beam.hatch'))
      out.push(...materialHatch(materialId, parts.cut, gc.effect, look, b.id));
    else if (across && !marked) out.push(...plainFill(b, parts.cut, wallFill()));
    const cross = marked ? gc.item('beam.cross') : null;
    if (cross)
      for (const [p, q] of sectionCross(parts.cut))
        out.push(line(b, [p, q], false, cross.stroke, 'kříž průřezu'));
    const cut = gc.item('beam.cut');
    if (cut) out.push(line(b, parts.cut, true, cut.stroke, 'trám v řezu'));
  }
  const axis = gx.item('beam.axis');
  if (axis) {
    const [p, q] = [s.axis.a, s.axis.b];
    if (Math.hypot(q.x - p.x, q.y - p.y) > 1) out.push(line(b, [p, q], false, axis.stroke, 'osa trámu'));
  }
  return out;
}

/** Výplň průřezu bez šrafy (hrubá podrobnost), jako má řezaná stěna (barvu dává styl, Studie šedou). */
function plainFill(b: Beam, polygon: readonly Vec2[], g: ResolvedEffect): Primitive[] {
  if (g.fillColor === null) return [];
  const source = { elementId: b.id, role: 'výplň řezu' };
  return [{ kind: 'fill', polygon, color: g.fillColor, transparency: g.transparency, source }];
}

/** Ocelový profil proříznutý rovinou půdorysu (sloup z IPE, jekl): obrys profilu, vyčernění nebo šrafa. */
function steelPlanCut(model: Model, b: Beam, z: number, gx: ElementGraphics, look: DrawLookup): Primitive[] {
  const g = gx.effect;
  const cuts = beamPartSolids(model, b)
    .map((x) => beamPlanParts(x, z).cut)
    .filter((p) => p.length >= 3);
  const shapes = union([], cuts);
  const materialId = beamSection(model, b).type?.materialId ?? '';
  const outline = gx.item('beam.cut')?.stroke;
  const rings = outline ? shapes.flatMap((sh) => [sh.outer, ...sh.holes]) : [];
  return [
    ...(gx.item('beam.hatchCross') ? cuts.flatMap((c) => materialHatch(materialId, c, g, look, b.id)) : []),
    ...(gx.item('beam.steelFill') ? shapes.flatMap((sh) => steelFill(sh, g.lineColor, b.id)) : []),
    ...rings.map((r) => line(b, r, true, outline as Stroke, 'trám v řezu')),
  ];
}

/** Trámy podlaží pohledu (hlavní model, viditelná vrstva Krov, funkce grafiky). */
export function drawBeams(model: Model, view: View, look: DrawLookup, log?: SkipLog): Primitive[] {
  if (!categoryState(model.display, view, 'beam').visible) return [];
  const places: TagPlace[] = [];
  const out = allBeams(model)
    .filter((b) => b.storeyId === view.storeyId && b.variant.kind === 'main')
    .flatMap(
      each(log, 'beam', (b) => {
        const facts = elementFacts(model, b);
        const g = resolveGraphics(model.display, view, facts);
        // Sloup z betonu má v hrubé podrobnosti výplň nosné stěny; vlastní výplň trámu má přednost.
        const wallFill = () =>
          cutGraphics(g).effect.fillColor !== null
            ? cutGraphics(g).effect
            : cutGraphics(resolveGraphics(model.display, view, { ...facts, category: 'wall' })).effect;
        const drawn = drawBeam(model, b, view.cutPlane, g, look, wallFill);
        if (g.effect.visible) places.push(planTagPlace(b, g));
        return drawn;
      }),
    );
  return [...out, ...beamTagPrims(model, places, { scale: view.scale, sizes: model.display.paperSizes })];
}

/** Místo značky v půdorysu: střed osy, směr osy v půdorysu (u sloupku nulový). */
function planTagPlace(b: Beam, g: ElementGraphics): TagPlace {
  const [p, q] = [b.start, b.end];
  return {
    beam: b,
    at: { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 },
    dir: { x: q.x - p.x, y: q.y - p.y },
    ...tagLook(g),
  };
}
