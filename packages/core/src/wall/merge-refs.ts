// Sloučení dvou stěn v uzlu (revize 09-2): kdy sloučit nejde a co všechno z druhé stěny přejde na sloučenou.
// Otvory a napojení řeší příkaz (wall.deleteNode); tady je vše ostatní, co na stěnu odkazuje – elektro,
// značka typu, výškové kóty a popisy skladby v řezech, vazba obrysu desky, pozednice, vetknuté schodiště.
import { pathLength } from '../geometry/index.ts';
import { electroFrame } from '../electro/place.ts';
import { hostOnWall } from '../electro/follow.ts';
import { mergedFooting } from '../footing/rehost.ts';
import type { Id } from '../ids/index.ts';
import type { Element, Model } from '../model/types.ts';
import { sameContent } from '../model/unchanged.ts';
import { lengthAt, stationAt } from '../opening/along.ts';
import { wallSection } from './queries.ts';
import type { SectionDimRef } from '../section-dim/types.ts';
import type { Slab } from '../slab/types.ts';
import type { Wall } from './types.ts';

const same = (a: unknown, b: unknown) => sameContent(a ?? null, b ?? null);

/** Hranice vrstev vůči referenční čáře (po normále, seřazené); stěna v opačném směru s obráceným znaménkem. */
function body(model: Model, w: Wall, flip: boolean) {
  const k = flip ? -1 : 1;
  return wallSection(model, w)
    .layers.map((l) => ({
      from: Math.min(k * l.from, k * l.to),
      to: Math.max(k * l.from, k * l.to),
      material: l.layer.materialId,
    }))
    .sort((a, b) => a.from - b.from);
}

/**
 * Proč stěny sloučit nejde, nebo null. Sloučená stěna přebírá vlastnosti první – co by se u druhé tiše
 * změnilo (výška, stav, poloha těla), sloučení zastaví (Revit a Archicad slučují jen shodné stěny).
 */
export function mergeBlock(model: Model, a: Wall, b: Wall, sameDirection: boolean): string | null {
  const height = [a.storeyId, a.height, a.topProfile, a.roofAttach, a.roofBase];
  if (!same(height, [b.storeyId, b.height, b.topProfile, b.roofAttach, b.roofBase]))
    return 'Stěny mají různou výšku (spodek, vršek nebo připojení ke střeše); nejdřív je sjednoť';
  if (a.status !== b.status || !same(a.variant, b.variant))
    return 'Stěny mají různý stav (stávající / nový / bourání); nejdřív ho sjednoť';
  if (!same(a.properties, b.properties) || !same(a.coping, b.coping))
    return 'Stěny mají různé vlastnosti (například požární odolnost) nebo oplechování; nejdřív je sjednoť';
  if (!same(a.ringBeam, b.ringBeam) || !same(a.plateDetail, b.plateDetail))
    return 'Stěny mají různý věnec nebo detail pod pozednicí; nejdřív je sjednoť';
  if (!same(a.front, b.front)) return 'Předstěna jde sloučit jen s předstěnou u téže stěny';
  if (a.taper || b.taper) return null;
  const [la, lb] = [body(model, a, false), body(model, b, !sameDirection)];
  const near = (x: number, y: number | undefined) => y !== undefined && Math.abs(x - y) <= 0.5;
  if (
    !la.every((l, i) => near(l.from, lb[i]?.from) && near(l.to, lb[i]?.to) && l.material === lb[i]?.material)
  )
    return 'Stěny mají různou polohu těla vůči ose (strana tloušťky nebo referenční čára); nejdřív je sjednoť';
  return null;
}

type Ref = { readonly kind: string; readonly elementId?: Id };
const to = <T extends Ref>(ref: T, from: Id, id: Id): T =>
  ref.elementId === from ? { ...ref, elementId: id } : ref;

/** Kóta v řezu: hranice vrstev druhé stěny → hranice sloučené stěny na stejném místě (jako v půdorysu, merge-dims.ts). */
function onMerged(m: Model, r: SectionDimRef, b: Wall, merged: Wall, sameDirection: boolean): SectionDimRef {
  const next = to(r, b.id, merged.id);
  if (next === r || next.kind !== 'layer') return next;
  const at = wallSection(m, b).layers[next.boundary]?.from;
  if (at === undefined) return next;
  const k = sameDirection ? 1 : -1;
  const i = wallSection(m, merged).layers.findIndex((l, n) => n > 0 && Math.abs(l.from - k * at) < 1);
  return i < 1 ? next : { ...next, boundary: i };
}

const mapRec = <T>(rec: Readonly<Record<Id, T>>, f: (x: T) => T | null): Record<Id, T> =>
  Object.fromEntries(
    Object.entries(rec).flatMap(([id, x]) => {
      const next = f(x);
      return next ? [[id, next]] : [];
    }),
  );

/** Anotace druhé stěny: značka typu a popis skladby jen když je sloučená stěna ještě nemá. */
function annotations(before: Model, m: Model, b: Wall, merged: Wall, sameDirection: boolean): Model {
  const tagged = new Set(
    Object.values(before.wallTags).flatMap((t) => (t.wallId === merged.id ? [t.storeyId] : [])),
  );
  const described = new Set(
    Object.values(before.compositionTags).flatMap((t) => (t.elementId === merged.id ? [t.sectionId] : [])),
  );
  const flip = { ref: 'opp', opp: 'ref', on: 'on' } as const;
  return {
    ...m,
    wallTags: mapRec(m.wallTags, (t) => {
      if (t.wallId !== b.id) return t;
      if (tagged.has(t.storeyId)) return null;
      tagged.add(t.storeyId);
      const at = stationAt(b.path, t.position * pathLength(b.path)).point;
      const position = lengthAt(merged.path, at) / pathLength(merged.path);
      return { ...t, wallId: merged.id, position, side: sameDirection ? t.side : flip[t.side] };
    }),
    compositionTags: mapRec(m.compositionTags, (t) => {
      if (t.elementId !== b.id) return t;
      if (described.has(t.sectionId)) return null;
      described.add(t.sectionId);
      return { ...t, elementId: merged.id };
    }),
    levelDims: mapRec(m.levelDims, (d) => ({ ...d, ref: to(d.ref, b.id, merged.id) })),
    planLevelDims: mapRec(m.planLevelDims, (d) => ({ ...d, ref: to(d.ref, b.id, merged.id) })),
    sectionDims: mapRec(m.sectionDims, (d) => ({
      ...d,
      a: onMerged(before, d.a, b, merged, sameDirection),
      b: onMerged(before, d.b, b, merged, sameDirection),
    })),
  };
}

/**
 * Hrany desky navázané na druhou stěnu nesou sloučenou stěnu (návrh deska-sleduje-stěny 3.2 bod 8); strana
 * desky se počítá vůči směru stěny, takže u opačně kreslené druhé stěny se obrátí.
 */
function slabOnMerged(el: Slab, from: Id, id: Id, sameDirection: boolean): Slab {
  if (!el.edges?.some((e) => e.link?.wallIds.includes(from))) return el;
  const edges = el.edges.map((e) => {
    if (!e.link?.wallIds.includes(from)) return e;
    const wallIds = [...new Set(e.link.wallIds.map((w) => (w === from ? id : w)))];
    const own = e.link.wallIds[0] === from && !sameDirection;
    const side = own ? (-e.link.side as 1 | -1) : e.link.side;
    return { ...e, link: { ...e.link, wallIds, side } };
  });
  return { ...el, edges };
}

/** Prvky, které se o druhou stěnu opírají: vazba obrysu desky, pozednice na koruně, zakončení trámu. */
function leaning(el: Element, from: Id, id: Id, sameDirection: boolean): Element {
  if (el.category === 'slab') return slabOnMerged(el, from, id, sameDirection);
  if (el.category !== 'beam') return el;
  const place =
    el.place?.kind === 'wall' && el.place.wallId === from ? { ...el.place, wallId: id } : el.place;
  const startCut = el.startCut && to(el.startCut, from, id);
  const endCut = el.endCut && to(el.endCut, from, id);
  if (place === el.place && startCut === el.startCut && endCut === el.endCut) return el;
  return { ...el, ...(place && { place }), ...(startCut && { startCut }), ...(endCut && { endCut }) };
}

/**
 * Model po sloučení (`m` už má sloučenou stěnu a nemá druhou stěnu `b`): vše, co odkazovalo na `b`,
 * odkazuje na sloučenou stěnu a zůstává na svém místě. `before` = model před příkazem.
 */
export function rehostToMerged(
  before: Model,
  m: Model,
  b: Wall,
  merged: Wall,
  sameDirection: boolean,
): Model {
  const electro = Object.values(before.electroElements).flatMap((el) => {
    if (el.host.kind !== 'wall' || el.host.wallId !== b.id) return [];
    const at = electroFrame(before, el)?.origin;
    return at ? [hostOnWall(m, el, merged, at)] : [];
  });
  const out = mergedFooting(before, annotations(before, m, b, merged, sameDirection), b.id, merged.id);
  return {
    ...out,
    electroElements: { ...out.electroElements, ...Object.fromEntries(electro.map((el) => [el.id, el])) },
    elements: mapRec(out.elements, (el) => leaning(el, b.id, merged.id, sameDirection)),
    stairs: mapRec(out.stairs, (s) => (s.wallId === b.id ? { ...s, wallId: merged.id } : s)),
    relations: mapRec(out.relations, (r) =>
      r.kind === 'wall-connection' && r.throughWallId === b.id ? { ...r, throughWallId: merged.id } : r,
    ),
  };
}
