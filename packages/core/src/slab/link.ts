// Deska sleduje stěny (návrh deska-sleduje-stěny 3.1–3.2; základy 14, 16, 23, 24): po každém příkazu se obrys
// přepočítá z vazeb – celá deska podle místnosti, nebo hrany navázané na stěny (sousední hrany se znovu
// protnou). Deska si drží poslední spočítaný obrys, aby ho kresba, 3D, IFC i výkazy četly stejně jako
// u ruční desky. Smazaná stěna uvolní hranu v poslední poloze; obrys, který nejde spočítat, zůstane.
import { dist, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { putElements } from '../model/update.ts';
import { followOutlineDims } from '../dimension/outline-follow.ts';
import { roomFloorOutline } from '../room/floor.ts';
import { roomInfo } from '../room/queries.ts';
import { roomShape } from '../room/shape.ts';
import { findWall } from '../wall/queries.ts';
import { relinkByContact } from './contact-edges.ts';
import { shapeFromEdges } from './edge-link.ts';
import { splitDiverged } from './edge-split.ts';
import { detachedSegments, edgeSegmentCount } from './edge-path.ts';
import { normalizeOutline, outlineError, slabArea } from './geometry.ts';
import { allSlabs, findSlab } from './queries.ts';
import { changedWalls, linkFromWalls } from './wall-contact.ts';
import type { Slab, SlabEdge, SlabLink } from './types.ts';

export interface SlabShape {
  readonly outline: readonly Vec2[];
  readonly holes: readonly (readonly Vec2[])[];
}

/** Obrys z vazby na místnost, nebo null, když ho nejde spočítat (neuzavřená místnost). */
export function linkedShape(model: Model, link: SlabLink): SlabShape | null {
  try {
    const room = model.rooms[link.roomId];
    const g = room ? roomShape(model, room) : undefined;
    if (!room || !g || g.state !== 'ok' || !g.outline.length) return null;
    // Podlaha vede i pod otvory dveří (proužky v otvorech, room/floor.ts).
    const f = roomFloorOutline(model, room, g);
    const outline = normalizeOutline(f.outline);
    return outlineError(outline) ? null : { outline, holes: f.holes };
  } catch {
    return null;
  }
}

const sameLoop = (a: readonly Vec2[], b: readonly Vec2[]) =>
  a.length === b.length && a.every((p, i) => dist(p, b[i] as Vec2) < 0.01);

const sameShape = (s: Slab, sh: SlabShape) =>
  sameLoop(s.outline, sh.outline) &&
  (s.holes ?? []).length === sh.holes.length &&
  sh.holes.every((h, i) => sameLoop(h, (s.holes ?? [])[i] as Vec2[]));

/** Deska vázaná na místnost podle nového modelu (smazaná místnost = vazba zanikne, hrany podle dotyku). */
function followRoom(model: Model, s: Slab, link: SlabLink): Slab {
  if (!model.rooms[link.roomId]) {
    const { link: _gone, ...rest } = s;
    return relinkByContact(model, rest, []);
  }
  const shape = linkedShape(model, link);
  if (!shape || sameShape(s, shape)) return s;
  const { holes: _old, ...rest } = s;
  return { ...rest, outline: shape.outline, ...(shape.holes.length && { holes: shape.holes }) };
}

const m2 = (mm2: number) => (mm2 / 1e6).toFixed(2).replace('.', ',');

/**
 * Upozornění: obrys podlahy se změnil, i když se místnost ani stěny kolem ní nezměnily – uložený byl ze starší verze
 * programu, která ho počítala jinak (nález z praxe 2026-12-30).
 */
function recalculatedNote(before: Model, after: Model, s: Slab, next: Slab, notes?: string[]) {
  if (!notes || !s.link || before.elements[s.id] !== s) return;
  const now = linkedShape(before, s.link);
  if (!now || !sameShape(next, now)) return;
  const [was, is] = [m2(slabArea(s)), m2(slabArea(next))];
  const number = after.rooms[s.link.roomId]?.number ?? '';
  if (was !== is)
    notes.push(
      `${label(after, s)} v místnosti ${number}: obrys byl z dřívější verze programu, přepočítal se podle dnešních stěn a otvorů – plocha ${was} → ${is} m².`,
    );
}

/** Hrany bez smazaných stěn; hrana, které nezbyla žádná stěna, se uvolní (oblouk po úsečkách). */
function liveEdges(model: Model, edges: readonly SlabEdge[]): { edges: SlabEdge[]; freed: number } {
  let freed = 0;
  const out = edges.flatMap((e): SlabEdge[] => {
    if (!e.link) return [e];
    const wallIds = e.link.wallIds.filter((id) => findWall(model, id));
    if (wallIds.length === e.link.wallIds.length) return [e];
    if (wallIds.length) return [{ ...e, link: { ...e.link, wallIds } }];
    freed++;
    return Array.from({ length: e.segments ?? 1 }, () => ({}));
  });
  return { edges: out, freed };
}

const label = (m: Model, s: Slab) => `Deska ${m.slabTypes[s.typeId]?.mark ?? ''}`.trim();

/** Změnilo se od `before` něco, z čeho se hrany desky počítají? */
function touched(before: Model, after: Model, s: Slab): boolean {
  if (before.elements[s.id] !== s) return true;
  if (before.wallTypes !== after.wallTypes || before.compositions !== after.compositions) return true;
  if (before.storeys !== after.storeys) return true;
  return (s.edges ?? []).some((e) =>
    e.link?.wallIds.some((id) => before.elements[id] !== after.elements[id]),
  );
}

/** Deska s hranami navázanými na stěny podle nového modelu (beze změny = stejný objekt). */
function followEdges(before: Model, after: Model, s: Slab, notes?: string[]): Slab {
  const edges = s.edges ?? [];
  // Příkaz změnil počet bodů obrysu a hrany nechal (neznámá úprava tvaru) → hrany znovu podle dotyku;
  // odpojené úsečky (zámek) se vezmou z desky před příkazem, ať se potichu nenavážou.
  if (edgeSegmentCount(edges) !== s.outline.length) {
    const old = findSlab(before, s.id);
    return relinkByContact(after, { ...s, edges: [] }, old ? detachedSegments(old) : []);
  }
  if (!edges.some((e) => e.link) || !touched(before, after, s)) return s;
  const live = liveEdges(after, edges);
  if (live.freed)
    notes?.push(`${label(after, s)}: stěna zmizela, hrana zůstala v poslední poloze bez vazby.`);
  // Části rozdělené stěny se rozjely → hrana se rozdělí na hrany po stěnách (nový roh, případně schod).
  const split = splitDiverged(after, s.outline, live.edges);
  const sh = shapeFromEdges(after, split?.outline ?? s.outline, split?.edges ?? live.edges);
  if (!sh) {
    notes?.push(`${label(after, s)}: vazbu na stěny nejde spočítat – deska drží poslední tvar.`);
    // Smazané stěny ve vazbě nezůstanou ani tak (RD-92).
    return live.edges.some((e, i) => e !== edges[i]) ? { ...s, edges: live.edges } : s;
  }
  if (split)
    notes?.push(
      `${label(after, s)}: části rozdělené stěny se rozjely – hrana se rozdělila na ${split.added + 1}.`,
    );
  if (!split && sameLoop(s.outline, sh.outline) && !live.freed && sh.edges.every((e, i) => e === edges[i]))
    return s;
  return { ...s, outline: sameLoop(s.outline, sh.outline) ? s.outline : sh.outline, edges: sh.edges };
}

/** Počet navázaných a odpojených hran. */
const counts = (s: Slab | undefined) => ({
  linked: (s?.edges ?? []).filter((e) => e.link).length,
  detached: (s?.edges ?? []).filter((e) => e.detached).length,
});

/** Upozornění: příkaz desku upravil a některá hrana se přestala dotýkat stěny (vazba uvolněna). */
function lostContactNote(before: Model, after: Model, s: Slab, notes?: string[]) {
  const prev = before.elements[s.id] as Slab | undefined;
  if (!prev || prev.edges === s.edges) return;
  const [a, b] = [counts(prev), counts(s)];
  const lost = a.linked - b.linked - (b.detached - a.detached);
  if (lost > 0)
    notes?.push(
      `${label(after, s)}: ${lost} ${lost === 1 ? 'hrana se přestala' : 'hrany se přestaly'} dotýkat stěny – vazba uvolněna.`,
    );
}

/**
 * Přepočítá obrysy vázaných desek po příkazu (jako otvor jde se stěnou, `followOpenings`) a kóty k hranám
 * desek, otvorů v deskách a 2D kresby převede na nová čísla hran (dimension/outline-follow.ts). `base` = model
 * před příkazem s obrysy, které příkaz jen otočil, už v nové poloze (transform/turned-outlines.ts).
 */
export const followSlabs = (before: Model, after: Model, notes?: string[], base = before): Model =>
  followOutlineDims(base, followShapes(before, after, notes), notes);

/** Upozornění: spojením místností je místnost podlahy nadbytečná, dvě podlahy leží na sobě. */
function doubledNote(m: Model, s: Slab, link: SlabLink, notes?: string[]) {
  const room = notes && m.rooms[link.roomId];
  if (!room || roomInfo(m, room).state !== 'redundant') return;
  notes.push(
    `Místnost ${room.number} je po spojení nadbytečná – smaž ji i s podlahou ${m.slabTypes[s.typeId]?.mark ?? ''} (ve výkazu se nepočítá).`,
  );
}

function followShapes(before: Model, after: Model, notes?: string[]): Model {
  const keys = ['elements', 'rooms', 'openings', 'wallTypes', 'compositions', 'storeys'] as const;
  if (keys.every((k) => before[k] === after[k])) return after;
  const slabs = allSlabs(after);
  const walls = slabs.some((s) => s.edges?.some((e) => !e.link && !e.detached))
    ? changedWalls(before, after)
    : new Set<Id>();
  const changed = slabs.flatMap((s) => {
    lostContactNote(before, after, s, notes);
    let next = s.link ? followRoom(after, s, s.link) : s.edges ? followEdges(before, after, s, notes) : s;
    const touch = linkFromWalls(after, next, walls);
    if (touch.linked)
      notes?.push(
        `${label(after, s)}: stěna se dotkla desky – navázáno ${touch.linked} ${touch.linked === 1 ? 'hrana' : 'hran'}.`,
      );
    next = touch.slab;
    if (next !== s && s.link) {
      doubledNote(after, s, s.link, notes);
      recalculatedNote(before, after, s, next, notes);
    }
    return next === s ? [] : [next];
  });
  return changed.length ? putElements(after, changed) : after;
}
