// Kresba trámu v půdorysu (S4a, české zvyklosti jako u střechy a desky): část nad rovinou řezu čárkovaně,
// část pod ní plnou čarou pohledu, průřez rovinou řezu (sloupek, krokev procházející řezem) perem řezu se
// šrafou materiálu. Tři podrobnosti (základ 5): hrubá = průřez s úhlopříčkami (kříž) bez šrafy, střední =
// šrafa materiálu, jemná = navíc osa trámu tence čerchovaně. Pero, barva, typ čáry a šrafa jen z funkce
// grafiky a materiálu (základy 11, 34).
import { LINE_USE, aboveStroke } from '../line-type/uses.ts';
import type { Vec3 } from '../covering/frame.ts';
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { elementFacts } from '../style/conditions.ts';
import { resolveGraphics } from '../style/graphics.ts';
import type { Detail, ResolvedEffect } from '../style/types.ts';
import { categoryState, detailOf } from '../view/effective.ts';
import type { View } from '../view/types.ts';
import { materialHatch, type DrawLookup } from '../wall/draw-hatch.ts';
import { beamPartSolids, beamSection, beamSolid, clippedPoints, hull2, type BeamSolid } from './geometry.ts';
import { isSteelProfile } from './profile.ts';
import { union } from '../covering/polygon.ts';
import { allBeams } from './queries.ts';
import { isLevelMember, isTransverse, steelCutLook, steelFill, timberCutLook } from './csn.ts';
import type { Beam } from './types.ts';
import { partVisible } from '../style/parts.ts';
import { beamTagPrims, type TagPlace } from './tags.ts';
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
  g: ResolvedEffect,
  detail: Detail,
  look: DrawLookup,
): Primitive[] {
  if (!g.visible) return [];
  const s = beamSolid(model, b);
  const z = (model.storeys[b.storeyId]?.elevation ?? 0) + cutPlane;
  const parts = beamPlanParts(s, z);
  // Pohled shora: vodorovný prvek pero pohledu, šikmý tenké pero (praxe výkresů krovu, beam/csn.ts).
  const seenPen = isLevelMember(s.frame.a) ? g.projectionPen : g.layerPen;
  const seen = (dashed: boolean): Stroke =>
    dashed ? aboveStroke({ color: g.lineColor }) : { pen: seenPen, color: g.lineColor, lineType: g.lineType };
  const cutStroke: Stroke = { pen: g.cutPen, color: g.lineColor, lineType: g.lineType };
  const out: Primitive[] = [];
  // Obrys, který leží přesně na průřezu (svislý sloupek), se nekreslí – jen průřez.
  const show = (poly: readonly Vec2[]) => poly.length >= 3 && !sameArea(poly, parts.cut);
  if (show(parts.above)) out.push(line(b, parts.above, true, seen(true), 'trám nad řezem'));
  if (show(parts.below)) out.push(line(b, parts.below, true, seen(false), 'trám pod řezem'));
  const type = beamSection(model, b).type;
  if (parts.cut.length >= 3 && isSteelProfile(type?.profile)) {
    out.push(...steelPlanCut(model, b, z, g, detail, look, cutStroke));
  } else if (parts.cut.length >= 3) {
    const materialId = type?.materialId ?? '';
    const lk = timberCutLook(detail, isTransverse(s.frame.a, { x: 0, y: 0, z: 1 }));
    if (lk.hatch) out.push(...materialHatch(materialId, parts.cut, g, look, b.id));
    if (lk.cross)
      for (const [p, q] of sectionCross(parts.cut))
        out.push(line(b, [p, q], false, { ...seen(false), pen: g.projectionPen }, 'kříž průřezu'));
    out.push(line(b, parts.cut, true, cutStroke, 'trám v řezu'));
  }
  if (detail === 'fine') {
    const axis: Stroke = { pen: g.layerPen, color: g.lineColor, lineType: LINE_USE.axis };
    const [p, q] = [s.axis.a, s.axis.b];
    if (Math.hypot(q.x - p.x, q.y - p.y) > 1) out.push(line(b, [p, q], false, axis, 'osa trámu'));
  }
  return out;
}

/** Ocelový profil proříznutý rovinou půdorysu (sloup z IPE, jekl): obrys profilu, vyčernění nebo šrafa. */
function steelPlanCut(
  model: Model,
  b: Beam,
  z: number,
  g: ResolvedEffect,
  detail: Detail,
  look: DrawLookup,
  stroke: Stroke,
): Primitive[] {
  const cuts = beamPartSolids(model, b)
    .map((x) => beamPlanParts(x, z).cut)
    .filter((p) => p.length >= 3);
  const shapes = union([], cuts);
  const lk = steelCutLook(detail);
  const materialId = beamSection(model, b).type?.materialId ?? '';
  return [
    ...(lk.hatch ? cuts.flatMap((c) => materialHatch(materialId, c, g, look, b.id)) : []),
    ...(lk.fill ? shapes.flatMap((sh) => steelFill(sh, g.lineColor, b.id)) : []),
    ...shapes.flatMap((sh) => [sh.outer, ...sh.holes]).map((r) => line(b, r, true, stroke, 'trám v řezu')),
  ];
}

/** Trámy podlaží pohledu (hlavní model, viditelná vrstva Krov, funkce grafiky). */
export function drawBeams(model: Model, view: View, look: DrawLookup, log?: SkipLog): Primitive[] {
  if (!categoryState(model.display, view, 'beam').visible) return [];
  const detail = detailOf(model.display, view);
  const places: TagPlace[] = [];
  const out = allBeams(model)
    .filter((b) => b.storeyId === view.storeyId && b.variant.kind === 'main')
    .flatMap(
      each(log, 'beam', (b) => {
        const g = resolveGraphics(model.display, view, elementFacts(model, b)).effect;
        const drawn = drawBeam(model, b, view.cutPlane, g, detail, look);
        if (g.visible) places.push(planTagPlace(b, g));
        return drawn;
      }),
    );
  const on = (key: string) => partVisible(model.display, view, key);
  const opts = {
    scale: view.scale,
    sizes: model.display.paperSizes,
    tag: on('beam.tag'),
    label: on('beam.label'),
  };
  return [...out, ...beamTagPrims(model, places, opts)];
}

/** Místo značky v půdorysu: střed osy, směr osy v půdorysu (u sloupku nulový). */
function planTagPlace(b: Beam, g: ResolvedEffect): TagPlace {
  const [p, q] = [b.start, b.end];
  return {
    beam: b,
    at: { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 },
    dir: { x: q.x - p.x, y: q.y - p.y },
    stroke: { pen: g.layerPen, color: g.lineColor, lineType: 'solid' },
    color: g.lineColor,
  };
}
