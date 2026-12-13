// Co se ve 3D ukáže: stěny a desky podle 3D pohledu (View3d z jádra: styl, vrstvy, filtr rekonstrukce,
// pravidla) – skrytá vrstva, filtr fáze i pravidlo „skrýt“ prvek vynechají, otvor skrytý filtrem stěnu
// nevyřízne (stejně jako v půdorysu, plán stěn Z10). Barva a průhlednost povrchu přes funkci grafiky.
// Jen čtení jádra.
import {
  allSlabOpenings,
  allSlabs,
  allRoofs,
  allBeams,
  allWalls,
  categoryState,
  elementFacts,
  openingFacts,
  resolveGraphics,
  slabOpeningFacts,
  type Element,
  type GraphicView,
  type Id,
  type Model,
  type Vec2,
  type View3d,
  type Wall,
  viewShows,
} from '@bim-light/core';
import type { Box3D } from './clip.ts';
import { cutTriangles, exactCut } from './clip-plane.ts';
import { clipTriangles } from './clip-triangles.ts';
import { surfaceSheets, type Sheet, type SheetFilter } from './surface-sheets.ts';
import { surfaceJoints, type JointLines } from './joint-lines.ts';
import { boxPlanes, cutSegments } from './clip-mesh.ts';
import { resolveOverlaps } from './overlaps.ts';
import { patchLook, patchSolid } from './patches.ts';
import { slabSolids } from './slab-solids.ts';
import { copingSolids } from './coping-solids.ts';
import { roofSolids3d } from './roof-solids.ts';
import { beamSolids3d } from './beam-solids.ts';
import { shownStairs, stairSolids3d } from './stair-solids.ts';
import { railingSolids3d, shownRailings } from './railing-solids.ts';
import { cabinetSolids3d, shownCabinets } from './cabinet-solids.ts';
import { itemSolids3d, shownItems } from './item-solids.ts';
import { shownWorktops, worktopSolids3d } from './worktop-solids.ts';
import { wallSolids, type Solid } from './solids.ts';
import { fillSolids3d, roofFillSolids3d } from './fill-solids-3d.ts';
import { lookOf, withLook } from './surface.ts';

function isShown(model: Model, view: GraphicView, el: Element): boolean {
  if (el.variant.kind !== 'main') return false;
  if (!categoryState(model.display, view, el.category).visible) return false;
  return resolveGraphics(model.display, view, elementFacts(model, el)).effect.visible;
}

/** Kopie modelu jen se zobrazenými stěnami, jejich napojeními a viditelnými otvory (model se nemění). */
export function shownModel(model: Model, view: GraphicView): { model: Model; walls: Wall[] } {
  const walls = allWalls(model).filter((w) => isShown(model, view, w));
  const keep = new Set(walls.map((w) => w.id));
  const pick = <T>(rec: Readonly<Record<Id, T>>, ok: (x: T) => boolean) =>
    Object.fromEntries(Object.entries(rec).filter(([, x]) => ok(x))) as Record<Id, T>;
  const elements = pick(model.elements, (e) => e.category !== 'wall' || keep.has(e.id));
  const relations = pick(
    model.relations,
    (r) => r.kind !== 'wall-connection' || (keep.has(r.relating.wallId) && keep.has(r.related.wallId)),
  );
  // Otvor vyřízne stěnu, když je vidět, nebo když má barevnou záplatu (probourání v Bouracích pracích).
  const openings = pick(model.openings, (o) => {
    const host = model.elements[o.hostId];
    if (!keep.has(o.hostId) || host?.category !== 'wall') return false;
    return (
      resolveGraphics(model.display, view, openingFacts(o)).effect.visible ||
      patchLook(model, view, o, host) !== null
    );
  });
  return { model: { ...model, elements, relations, openings }, walls };
}

/** Barva a průhlednost povrchu prvku z funkce grafiky (pravidlo / styl), jinak materiál. */
const surfaced = (model: Model, view: GraphicView, el: Element, solids: Solid[]): Solid[] =>
  withLook(solids, lookOf(resolveGraphics(model.display, view, elementFacts(model, el)).effect));

/** Obrysy viditelných otvorů v desce (filtr rekonstrukce: skrytý otvor desku neprořízne, jako u stěn). */
function slabHoles(model: Model, view: GraphicView, slabId: Id): Vec2[][] {
  return allSlabOpenings(model)
    .filter(
      (o) =>
        o.hostIds.includes(slabId) &&
        o.variant.kind === 'main' &&
        resolveGraphics(model.display, view, slabOpeningFacts(o)).effect.visible,
    )
    .map((o) => [...o.outline]);
}

/** Záplaty rekonstrukce u otvorů stěny (probourání, zazdívka) jako barevné bloky. */
function patchesOf(model: Model, view: GraphicView, w: Wall): Solid[] {
  return Object.values(model.openings).flatMap((o) => {
    const look = o.hostId === w.id ? patchLook(model, view, o, w) : null;
    const solid = look ? patchSolid(model, o, w, look) : null;
    return solid ? [solid] : [];
  });
}

/**
 * Tělesa modelu pro 3D okno; `only` = jen tyto prvky, null = vše; `storeys` = jen prvky těchto podlaží (rozsah
 * podlaží), null = všechna. Skrytí v pohledu a dočasné skrytí / izolace (F4, Alt+H / Alt+I) prvek jen nekreslí – napojení
 * a ořezy (stěna pod skrytou střechou) se počítají dál z celého modelu. Napojení jen mezi zobrazenými stěnami.
 */
export function modelSolids(
  model: Model,
  view: GraphicView,
  only: ReadonlySet<Id> | null = null,
  storeys: ReadonlySet<Id> | null = null,
  openCabinets = false,
): Solid[] {
  const shown = shownModel(model, view);
  const want = (e: Element) =>
    (!only || only.has(e.id)) && (!storeys || storeys.has(e.storeyId)) && viewShows(model, view, e.id);
  const slabs = allSlabs(model).filter((d) => want(d) && isShown(model, view, d));
  const roofs = allRoofs(model).filter((d) => want(d) && isShown(model, view, d));
  const beams = allBeams(model).filter((d) => want(d) && isShown(model, view, d));
  const all = [
    ...shown.walls
      .filter(want)
      .flatMap((w) => [
        ...surfaced(model, view, w, wallSolids(shown.model, w)),
        ...copingSolids(shown.model, w),
        ...patchesOf(shown.model, view, w),
      ]),
    ...slabs.flatMap((d) => surfaced(model, view, d, slabSolids(model, d, slabHoles(model, view, d.id)))),
    ...roofs.flatMap((r) => surfaced(model, view, r, roofSolids3d(model, r))),
    ...beams.flatMap((b) => surfaced(model, view, b, beamSolids3d(model, b))),
    ...shownStairs(model, view)
      .filter((s) => (!only || only.has(s.id)) && (!storeys || storeys.has(s.storeyId)))
      .flatMap((s) => stairSolids3d(model, s)),
  ];
  // Zábradlí (S3) stojí na stupních – překryvy se u něj neřeší (jako okna).
  const rails = shownRailings(model, view)
    .filter((r) => (!only || only.has(r.id)) && (!storeys || storeys.has(r.storeyId)))
    .flatMap((r) => railingSolids3d(model, r));
  // Skříně (nábytek N1) stojí volně v prostoru – překryvy se neřeší.
  const cabinets = shownCabinets(model, view)
    .filter((c) => (!only || only.has(c.id)) && (!storeys || storeys.has(c.storeyId)))
    .flatMap((c) => cabinetSolids3d(model, c, openCabinets));
  const items = shownItems(model, view)
    .filter((it) => (!only || only.has(it.id)) && (!storeys || storeys.has(it.storeyId)))
    .flatMap((it) => itemSolids3d(model, it));
  const worktops = shownWorktops(model, view)
    .filter((w) => (!only || only.has(w.id)) && (!storeys || storeys.has(w.storeyId)))
    .flatMap((w) => worktopSolids3d(model, w));
  // Uložení stropu řeší jádro (junction/slab-wall.ts, priorita materiálů); zbylé překryvy (pojistka proti
  // prolínání ploch): stěna má přednost, deska se v ní vyřízne.
  // Okna a dveře leží v otvoru (ne ve stěně) – překryvy se u nich neřeší.
  const fills = [
    ...shown.walls.filter(want).flatMap((w) => fillSolids3d(shown.model, view, w)),
    ...roofs.flatMap((r) => roofFillSolids3d(model, view, r)),
  ];
  return [
    ...resolveOverlaps(all, (id) => (model.elements[id]?.category === 'wall' ? 2 : 1)),
    ...fills,
    ...rails,
    ...cabinets,
    ...items,
    ...worktops,
  ];
}

/** Prvky pro „Zobrazit výběr ve 3D“: vybrané stěny a desky a hostitelé vybraných otvorů (i v deskách). */
export function selectionElements(
  model: Model,
  walls: readonly Id[],
  openings: readonly Id[],
  slabs: readonly Id[] = [],
  slabOpenings: readonly Id[] = [],
  roofs: readonly Id[] = [],
  beams: readonly Id[] = [],
): Set<Id> {
  const hosts = openings.map((id) => model.openings[id]?.hostId).filter((x): x is Id => !!x);
  const slabHosts = slabOpenings.flatMap((id) => model.slabOpenings[id]?.hostIds ?? []);
  return new Set([...walls, ...hosts, ...slabs, ...slabHosts, ...roofs, ...beams]);
}

/** Filtr povrchů 3D pohledu: zobrazené stěny, podlaží, výběr F4 nebo izolace. */
function sheetFilter(model: Model, view: View3d, only: ReadonlySet<Id> | null): SheetFilter {
  const t = view.temporary;
  const walls = new Set(
    shownModel(model, view)
      .walls.filter((w) => viewShows(model, view, w.id))
      .map((w) => w.id),
  );
  const storeys = view.storeyIds ? new Set(view.storeyIds) : null;
  const isolated = t?.mode === 'isolate' ? new Set(t.elementIds) : null;
  return { walls, storeys, only: only ?? isolated };
}

/** Povrchy místností a jejich spáry pro 3D okno: podle filtru, oříznuté kvádrem a řezem. */
export function viewSheets(
  model: Model,
  view: View3d,
  only: ReadonlySet<Id> | null,
  box: Box3D | null,
): { sheets: Sheet[]; joints: JointLines[] } {
  const all = surfaceSheets(model, view, sheetFilter(model, view, only));
  const joints = surfaceJoints(model, view, new Set(all.map((x) => x.id)));
  const cut = view.cutPlane && exactCut(view.cutPlane) ? view.cutPlane : null;
  if (!box && !cut) return { sheets: all, joints };
  const planes = [...(box ? boxPlanes(box) : []), ...(cut ? [cut] : [])];
  const clip = (p: readonly number[]) => {
    const inBox = box ? clipTriangles(p, box) : [...p];
    return cut ? cutTriangles(inBox, cut) : inBox;
  };
  const clipLines = (p: readonly number[]) => planes.reduce<number[]>((q, pl) => cutSegments(q, pl), [...p]);
  return {
    sheets: all.map((x) => ({ ...x, positions: clip(x.positions) })).filter((x) => x.positions.length > 0),
    joints: joints
      .map((x) => ({ ...x, positions: clipLines(x.positions) }))
      .filter((x) => x.positions.length > 0),
  };
}
