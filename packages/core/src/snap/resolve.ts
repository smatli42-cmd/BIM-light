// Výsledný bod pod kurzorem: kandidát přichycení (C střídá) → uzel mřížky (je-li zapnutá) → úhlový krok
// → pomocná čára → volný bod.
// Alt přichytávání vypne (katalog kreslení 2.7); zadané číslo má vždy přednost (řeší volající, 2.5).
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { allWallGeometry, type WallGeometry } from '../wall/geometry.ts';
import { guideTolerance } from './direction.ts';
import { freePoint, nearestRow, snapAngle } from './angle.ts';
import { candidate, outlineCorners, snapCandidates } from './candidates.ts';
import { furnitureCandidates, furnitureNear } from './furniture-snap.ts';
import { outlineCandidates, outlineEdges, outlinePoints, snapOutlines } from './outline-snap.ts';
import type { RayPath } from './face-snap.ts';
import type { SnapCandidate, SnapOptions, SnapResult } from './types.ts';
import type { SnapOutline } from './outline-snap.ts';
import { traceCandidates, traceCorners } from './trace-snap.ts';
import { draftCandidates, draftPoints, snapDrafts, type SnapDraft } from './draft-snap.ts';
import { extensionCandidates } from './extension-snap.ts';
import { osnapModeOf } from './osnap.ts';

/** Geometrie stěn podlaží, ke kterým se dá přichytit. */
export function snapGeometry(model: Model, storeyId: Id, exclude?: ReadonlySet<Id>): WallGeometry[] {
  return [...allWallGeometry(model, storeyId).values()].filter((g) => !exclude?.has(g.wallId));
}

/** Kandidáti mimo stěny: obrysy desek a trámů, úchyty, odkaz trasování a 2D kresba. */
function extraCandidates(geoms: readonly WallGeometry[], raw: Vec2, o: SnapOptions): SnapCandidate[] {
  const from = o.from ?? null;
  const outlines = o.outlines ?? [];
  const grips = (o.points ?? [])
    .filter((p) => Math.hypot(p.x - raw.x, p.y - raw.y) <= o.tolerance)
    .map((p) => ({
      ...candidate({ x: p.x, y: p.y }, 'endpoint'),
      label: p.label ?? 'úchyt',
      mode: 'node' as const,
    }));
  const ext = o.osnap?.includes('extension')
    ? extensionCandidates(geoms, outlines, o.drafts ?? [], raw, o.tolerance)
    : [];
  return [
    ...outlineCandidates(outlines, geoms, raw, o.tolerance, from),
    ...furnitureCandidates(o.furniture ?? [], geoms, raw, o.tolerance, from),
    ...grips,
    ...(o.trace ? traceCandidates(o.trace, raw, o.tolerance, from) : []),
    ...draftCandidates(o.drafts ?? [], geoms, outlines, raw, o.tolerance, from),
    ...ext,
  ];
}

/** Jen zapnuté druhy úchopu F3 (osnap.ts); bez sady všechny. */
function osnapKeep(o: SnapOptions): (c: SnapCandidate) => boolean {
  if (!o.osnap) return () => true;
  const on = new Set(o.osnap);
  return (c) => on.has(osnapModeOf(c));
}

/** Čáry 2D kresby a hrany obrysů pro průsečík se zamčeným směrem. */
function rayPaths(drafts: readonly SnapDraft[], outlines: readonly SnapOutline[]): RayPath[] {
  return [
    ...drafts.flatMap((d) => d.segments.map((path) => ({ path, label: 'na čáře', ownerId: d.ownerId }))),
    ...outlines.flatMap((ol) =>
      outlineEdges(ol.points).map((path) => ({ path, label: 'hrana', ownerId: ol.ownerId })),
    ),
  ];
}

/** Přichytí bod; `geoms` lze předat předpočítané (výkon při pohybu myši). */
export function resolveSnap(geoms: readonly WallGeometry[], raw: Vec2, given: SnapOptions): SnapResult {
  if (given.disabled) return { point: raw, snap: null, guides: [] };
  const furniture = furnitureNear(given.furniture ?? [], raw, given.tolerance);
  return resolved(geoms, raw, { ...given, furniture });
}

function resolved(geoms: readonly WallGeometry[], raw: Vec2, o: SnapOptions): SnapResult {
  const from = o.from ?? null;
  const outlines = o.outlines ?? [];
  const ray = {
    prevDir: o.prevDir ?? null,
    orthoOnly: o.orthoOnly ?? false,
    step: o.angleStep,
    edgeDirs: o.edgeDirs,
    reach: o.directionReach,
    paths:
      from && !o.noObjects
        ? rayPaths(o.drafts ?? [], [...outlines, ...(o.furniture ?? []).map((f) => f.outline)])
        : [],
  };
  // F3 vypnutý (ED2): bez bodů prvků; ortho, polární úhly, krok rastru a zaokrouhlení platí dál.
  const list = o.noObjects
    ? []
    : snapCandidates(geoms, raw, o.tolerance, from, ray, extraCandidates(geoms, raw, o), osnapKeep(o));
  if (rowWins(raw, o, list))
    return freePoint(raw, null, draftPoints(o.drafts ?? []), o.tolerance, o.roundStep, o.rows, true);
  if (list.length) {
    const i = (((o.cycle ?? 0) % list.length) + list.length) % list.length;
    const c = list[i];
    if (c) {
      const snap = {
        kind: c.kind,
        label: c.label,
        index: i,
        count: list.length,
        wallId: c.wallId,
        face: c.face,
        ownerId: c.ownerId,
        ...(c.traced && { traced: true }),
      };
      return { point: c.point, snap, guides: c.guide ? [c.guide] : [] };
    }
  }
  const node = gridNode(raw, o);
  if (node) return node;
  const corners = o.noObjects
    ? []
    : [
        ...outlineCorners(geoms),
        ...outlinePoints(outlines),
        ...draftPoints(o.drafts ?? []),
        ...(o.points ?? []),
        ...(o.guidePoints ?? []),
        ...(o.trace ? traceCorners(o.trace) : []),
      ];
  const ends = [...(from ? [from] : []), ...(o.ends ?? [])];
  const guideTol = guideTolerance(raw, o.tolerance, o.orthoOnly ? undefined : o.directionReach, ends);
  if (from && (o.polar !== false || o.orthoOnly)) {
    const steps = {
      reach: o.directionReach,
      guideTol,
      ...(o.angleStep && { step: o.angleStep }),
      ...(o.edgeDirs && { edgeDirs: o.edgeDirs }),
      ...(o.roundStep && { round: o.roundStep }),
    };
    const a = snapAngle(raw, from, o.prevDir ?? null, o.orthoOnly ?? false, corners, o.tolerance, steps);
    if (a) return a;
  }
  return freePoint(raw, from, corners, o.tolerance, o.roundStep, o.rows, false, guideTol);
}

/** Srovná se text účařím dřív než vložným bodem na čáru? Body (konec, roh, průsečík) mají přednost dál. */
function rowWins(raw: Vec2, o: SnapOptions, list: readonly SnapCandidate[]): boolean {
  if (!o.rowsFirst || o.orthoOnly || o.gridLock || !nearestRow(raw.y, o.rows ?? [], o.tolerance))
    return false;
  return list.every((c) => c.kind === 'face' || c.kind === 'perpendicular' || c.kind === 'tangent');
}

/** Uzel mřížky: s krokem rastru (`gridLock`) vždy, jinak jen v toleranci; bez mřížky null. */
function gridNode(raw: Vec2, o: SnapOptions): SnapResult | null {
  const g = o.grid && o.grid > 0 ? o.grid : null;
  if (!g) return null;
  const node = { x: Math.round(raw.x / g) * g, y: Math.round(raw.y / g) * g };
  if (!o.gridLock && Math.hypot(node.x - raw.x, node.y - raw.y) > o.tolerance) return null;
  return { point: node, snap: { kind: 'grid', label: 'mřížka', index: 0, count: 1 }, guides: [] };
}

/** Zkratka: přichytí bod k modelu podlaží (stěny, desky a otvory v deskách). */
export function snapPoint(model: Model, storeyId: Id, raw: Vec2, o: SnapOptions): SnapResult {
  const outlines = o.outlines ?? snapOutlines(model, storeyId, o.exclude);
  const drafts = o.drafts ?? snapDrafts(model, { kind: 'storey', storeyId }, o.exclude);
  return resolveSnap(snapGeometry(model, storeyId, o.exclude), raw, { ...o, outlines, drafts });
}

/** Směry hran stěn a obrysů (radiány, bez duplicit po 0,1°) pro rovnoběžky a kolmice (přesun a kopie). */
export function snapEdgeDirs(geoms: readonly WallGeometry[], outlines: readonly SnapOutline[]): number[] {
  const out: number[] = [];
  const add = (a: Vec2, b: Vec2) => {
    if (Math.hypot(b.x - a.x, b.y - a.y) < 1) return;
    const d = ((Math.atan2(b.y - a.y, b.x - a.x) % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2);
    if (!out.some((x) => Math.abs(x - d) < 0.0017)) out.push(d);
  };
  for (const g of geoms) if (g.faces.ref.kind === 'line') add(g.faces.ref.start, g.faces.ref.end);
  for (const o of outlines) o.points.forEach((p, i) => add(p, o.points[(i + 1) % o.points.length] as Vec2));
  return out;
}
