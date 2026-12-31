// Výběr prvků v řezu a pohledu (pokyn uživatele 2026-11-27; pravidla-interakce → Výběr, Revit / Archicad):
// bod výkresu řezu (u, z) → prvky pod ním (řezané kusy, pak pohledové plochy podle hloubky, otvor před svou
// stěnou, trám krovu, střecha), rámeček zleva = celé prvky, zprava = i protnuté. Stejný výpočet jako kresba (cut, projection).
import { distToSegment as segDist } from '../geometry/inside.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { openingFootprint } from '../opening/footprint.ts';
import { openingLevels, openingsOf } from '../opening/geometry.ts';
import { clearInSection } from '../reveal/section.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { inRect, polygonTouchesRect, type Rect } from '../selection/rect.ts';
import { cropToRange } from './cut.ts';
import { shownRoofCut, shownSlabCut, shownWallCut } from './shown-cut.ts';
import { sectionMemo } from './drawn-model.ts';
import { effectiveFrame, type SectionFrame } from './frame.ts';
import { extentInZone, slabProjection, wallProjection } from './projection.ts';
import { planePolygon } from '../covering/polygon.ts';
import { sectionStairs } from './stairs.ts';
import type { Section } from './types.ts';
import { sectionElements } from './visible.ts';
import type { Wall } from '../wall/types.ts';
import { beamCut, beamProjection } from '../beam/section.ts';
import { boxCut, boxProjection } from '../beam-box/section.ts';
import { suspendedCut, suspendedProjection } from '../ceiling/section.ts';
import { cutFixtures, projectedFixtures } from '../ceiling-fixture/section.ts';
import { footingCut } from '../footing/section.ts';
import { roofProjection } from '../roof/section.ts';

/** Plochy prvku na výkrese řezu a jeho hloubka (řezaný = −1, otvor o kousek před svou stěnou). */
export interface SectionShape {
  readonly id: Id;
  readonly category:
    'wall' | 'slab' | 'opening' | 'beam' | 'roof' | 'stair' | 'railing' | 'footing' | 'ceiling' | 'electro';
  readonly depth: number;
  readonly shapes: readonly PlanePolygon[];
}

const rect = (u0: number, z0: number, u1: number, z1: number): Vec2[] => [
  { x: u0, y: z0 },
  { x: u1, y: z0 },
  { x: u1, y: z1 },
  { x: u0, y: z1 },
];

/** Otvory stěny na výkrese: v rovině řezu (úseky půdorysu otvoru) i za ní (rozsah v pásmu pohledu). */
// Hloubka otvoru: řezaný otvor těsně před rovinou (−1,5), otvor za rovinou ve své vlastní hloubce o kousek
// před líc stěny – ne hloubka řezané stěny (hlášení uživatele: okno za rovinou překrylo řezanou stěnu).
export function openingShapes(m: Model, wall: Wall, f: SectionFrame): SectionShape[] {
  const crop = (shapes: PlanePolygon[]) => cropToRange(shapes, f.range ?? null);
  return openingsOf(m, wall.id).flatMap((o) => {
    const { bottom, top } = openingLevels(m, o, wall);
    const foot = openingFootprint(m, o, wall);
    // Řezaný otvor = volný prostor ve svém tvaru i s ostěním; vrstvy zalomené do něj patří stěně.
    const cut = crop(clearInSection(m, wall, o, f));
    if (cut.length) return [{ id: o.id, category: 'opening' as const, depth: -1.5, shapes: cut }];
    const e = extentInZone(f, planePolygon(foot));
    if (!e) return [];
    const shapes = crop(e.spans.map(([a, b]) => ({ outer: rect(a, bottom, b, top), holes: [] })));
    // Celý mimo rozsah výšky: na výkrese není, nesmí ho vzít ani výběr rámečkem.
    return shapes.length ? [{ id: o.id, category: 'opening' as const, depth: e.depth - 0.5, shapes }] : [];
  });
}

/** Plochy všech viditelných prvků řezu (výběr, rámeček); mezipaměť podle prvků modelu a řezu. */
export const sectionShapes = sectionMemo(shapesOf);

function shapesOf(model: Model, s: Section): SectionShape[] {
  const f = effectiveFrame(model.sectionPresets, s);
  const els = sectionElements(model, s);
  const m = els.model;
  const out: SectionShape[] = [];
  for (const x of els.walls) {
    const { wall } = x;
    const cut = s.kind === 'section' ? shownWallCut(m, x, f, s.range).flatMap((p) => p.shapes) : [];
    const proj = wallProjection(m, wall, f, s.range);
    if (cut.length) out.push({ id: wall.id, category: 'wall', depth: -1, shapes: cut });
    if (proj) out.push({ id: wall.id, category: 'wall', depth: proj.depth, shapes: proj.shapes });
    if (cut.length || proj) out.push(...openingShapes(m, wall, f));
  }
  for (const x of els.slabs) {
    const slab = x.slab;
    const cut = s.kind === 'section' ? shownSlabCut(m, x, f, s.range).flatMap((p) => p.shapes) : [];
    const proj = slabProjection(m, slab, f, s.range);
    if (cut.length) out.push({ id: slab.id, category: 'slab', depth: -1, shapes: cut });
    if (proj) out.push({ id: slab.id, category: 'slab', depth: proj.depth, shapes: proj.shapes });
  }
  for (const { beam } of els.beams) {
    const cut = s.kind === 'section' ? beamCut(m, beam, f, s.range).flatMap((p) => p.shapes) : [];
    if (cut.length) out.push({ id: beam.id, category: 'beam', depth: -2, shapes: cut });
    for (const pr of beamProjection(m, beam, f, s.range))
      out.push({ id: beam.id, category: 'beam', depth: pr.depth, shapes: pr.shapes });
  }
  for (const { s: ft } of els.footings) {
    const cut = s.kind === 'section' ? footingCut(ft, f, s.range).flatMap((p) => p.shapes) : [];
    if (cut.length) out.push({ id: ft.footing.id, category: 'footing', depth: -1, shapes: cut });
  }
  for (const { s: c } of els.ceilings) {
    const { id } = c.ceiling;
    const cut = s.kind === 'section' ? suspendedCut(m, c, f, s.range).flatMap((p) => p.shapes) : [];
    if (cut.length) out.push({ id, category: 'ceiling', depth: -1, shapes: cut });
    for (const pr of suspendedProjection(m, c, f, s.range))
      out.push({ id, category: 'ceiling', depth: pr.depth, shapes: pr.shapes });
  }
  for (const { s: b } of els.boxes) {
    const { id } = b.box;
    const cut = s.kind === 'section' ? boxCut(m, b, f, s.range).flatMap((p) => p.shapes) : [];
    if (cut.length) out.push({ id, category: 'ceiling', depth: -1, shapes: cut });
    for (const pr of boxProjection(m, b, f, s.range))
      out.push({ id, category: 'ceiling', depth: pr.depth, shapes: pr.shapes });
  }
  // Zařízení v podhledu leží před deskou, ve které jsou.
  for (const { s: x, shapes } of cutFixtures(m, s, f))
    out.push({ id: x.x.el.id, category: 'electro', depth: -2, shapes });
  for (const pr of projectedFixtures(m, s, f))
    out.push({ id: pr.elementId, category: 'electro', depth: pr.depth, shapes: pr.shapes });
  // Střecha (hlášení uživatele 2026-11-28): řezaná rovina jako deska (−1, trám v rovině řezu −2 má přednost),
  // pohledová plocha za rovinou ve své hloubce.
  for (const x of els.roofs) {
    const { roof } = x;
    const cut = s.kind === 'section' ? shownRoofCut(m, x, f, s.range).flatMap((p) => p.shapes) : [];
    if (cut.length) out.push({ id: roof.id, category: 'roof', depth: -1, shapes: cut });
    for (const pr of roofProjection(m, roof, f, s.range))
      out.push({ id: roof.id, category: 'roof', depth: pr.depth, shapes: pr.shapes });
  }
  // Schodiště (S2) a zábradlí (S3): průřez před pohledovými plochami.
  const st = sectionStairs(m, s, f);
  const cat = (id: Id) => (m.railings?.[id] ? ('railing' as const) : ('stair' as const));
  for (const c of st.cut)
    out.push({
      id: c.elementId,
      category: cat(c.elementId),
      depth: -1,
      shapes: c.pieces.flatMap((p) => p.shapes),
    });
  for (const pr of st.proj)
    out.push({ id: pr.elementId, category: cat(pr.elementId), depth: pr.depth, shapes: pr.shapes });
  // Prvek, ze kterého v řezu nic není vidět (mimo hloubku): rámeček a Ctrl+A by vybraly neviditelné.
  return out.filter((x) => x.shapes.some((sh) => sh.outer.length));
}

const nearRing = (p: Vec2, r: readonly Vec2[], tol: number) =>
  r.some((a, i) => segDist(p, a, r[(i + 1) % r.length] as Vec2) <= tol);

function contains(sh: PlanePolygon, p: Vec2, tol: number): boolean {
  if (nearRing(p, sh.outer, tol)) return true;
  return pointInPolygon(p, sh.outer) && !sh.holes.some((h) => pointInPolygon(p, h) && !nearRing(p, h, tol));
}

/**
 * Prvky pod bodem výkresu řezu (u, z), nejbližší první; tolerance v mm výkresu. Plocha, do které bod padne
 * přesně, má přednost před plochou jen v toleranci (úzký proužek stěny řezané podélně vedle rámu dveří –
 * detail výstupu schodiště K5b).
 */
export function sectionPickAt(model: Model, s: Section, p: Vec2, tol: number): Id[] {
  const hits = sectionShapes(model, s)
    .filter((x) => x.shapes.some((sh) => contains(sh, p, tol)))
    .map((x) => ({ x, exact: x.shapes.some((sh) => contains(sh, p, 0)) }))
    .sort((a, b) => Number(b.exact) - Number(a.exact) || a.x.depth - b.x.depth);
  return [...new Set(hits.map((h) => h.x.id))];
}

/** Rámeček na výkrese: `crossing` = i protnuté (zprava doleva), jinak jen celé prvky (zleva doprava). */
export function sectionPickBox(model: Model, s: Section, a: Vec2, b: Vec2, crossing: boolean): Id[] {
  const [x0, x1, y0, y1] = [Math.min(a.x, b.x), Math.max(a.x, b.x), Math.min(a.y, b.y), Math.max(a.y, b.y)];
  const box: Rect = { x0, x1, y0, y1 };
  const byId = new Map<Id, (readonly Vec2[])[]>();
  for (const x of sectionShapes(model, s))
    byId.set(x.id, [...(byId.get(x.id) ?? []), ...x.shapes.map((sh) => sh.outer)]);
  // Protnutý = rámeček se dotkne plochy prvku, ne jen její obálky (stejně jako v půdorysu).
  return [...byId].flatMap(([id, rings]) =>
    rings.flat().every((p) => inRect(p, box)) || (crossing && rings.some((r) => polygonTouchesRect(r, box)))
      ? [id]
      : [],
  );
}
