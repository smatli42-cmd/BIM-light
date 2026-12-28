// Rozdělení stěny (revize 09-3; opak sloučení v merge-refs.ts a merge-dims.ts): co na původní stěně viselo,
// zůstane na svém místě a přejde na tu část, u které leží. Otvory, napojení a elektro řeší jinde (wall.split,
// electro/follow.ts); tady je členství ve skupině, kóty, značka typu, popisy v řezech, vazba obrysu desky,
// pozednice a zakončení trámu, vetknuté schodiště a přepisy povrchů v místnostech.
import { dimensionLine, withLineThrough } from '../dimension/align.ts';
import { angleGeometry, dimensionWallIds } from '../dimension/measure.ts';
import { isOutlineRef, type Dimension, type DimRef } from '../dimension/types.ts';
import { dropPlace } from '../beam/follow.ts';
import { carrierOf, dot, intersect, pathLength, pointAt, sub, type Vec2 } from '../geometry/index.ts';
import { nearestOnPath } from '../geometry/nearest.ts';
import { splitLength } from './split-length.ts';
import { splitFooting } from '../footing/rehost.ts';
import type { Id } from '../ids/index.ts';
import type { Element, Model } from '../model/types.ts';
import { putDimensions } from '../model/update.ts';
import { lengthAt, stationAt } from '../opening/along.ts';
import type { Room } from '../room/types.ts';
import { sectionFrame, toFrame } from '../section/frame.ts';
import type { SectionDimRef } from '../section-dim/types.ts';
import type { Wall } from './types.ts';

/** Původní stěna `w`, její části `a` (nese id původní) a `b` (nová) a staničení středu řezu na `w` (mm). */
export interface SplitParts {
  readonly w: Wall;
  readonly a: Wall;
  readonly b: Wall;
  readonly sMid: number;
  /** Id pro kopie prvků, které má mít každá část vlastní (základ). */
  readonly newId: () => Id;
}

type Ref = { readonly kind: string; readonly elementId?: Id };
const mapRec = <T>(rec: Readonly<Record<Id, T>>, f: (x: T) => T): Record<Id, T> =>
  Object.fromEntries(Object.entries(rec).map(([id, x]) => [id, f(x)]));
const after = (ids: readonly Id[], id: Id, next: Id): Id[] =>
  ids.flatMap((x) => (x === id ? [x, next] : [x]));

/** Leží bod (promítnutý na původní stěnu) na nové části? */
const onB = (s: SplitParts, p: Vec2): boolean => lengthAt(s.w.path, p) >= s.sMid;

/** Nová část je členem skupiny původní stěny (a je vyloučená tam, kde byla původní). */
function groups(m: Model, s: SplitParts): Model {
  const id = s.w.id;
  return {
    ...m,
    groups: mapRec(m.groups, (g) => {
      if (!g.memberIds.includes(id) && !g.excluded?.includes(id)) return g;
      const excluded = g.excluded && after(g.excluded, id, s.b.id);
      return { ...g, memberIds: after(g.memberIds, id, s.b.id), ...(excluded && { excluded }) };
    }),
  };
}

/** Odkaz kóty: vzdálené čelo patří nové části; líce a osa zůstávají u první (čára se vrátí na místo). */
const dimRef = (r: DimRef, s: SplitParts): DimRef =>
  !isOutlineRef(r) && r.wallId === s.w.id && !r.openingId && r.face === 'end' ? { ...r, wallId: s.b.id } : r;

/** Úhlová kóta: část, která od vrcholu míří stejným směrem jako původní stěna (hodnota se nezmění). */
function angular(before: Model, wallIds: readonly [Id, Id], s: SplitParts): [Id, Id] {
  const vertex = angleGeometry(before, wallIds)?.vertex;
  if (!vertex) return [wallIds[0], wallIds[1]];
  const dir = sub(pointAt(s.w.path, 0.5), vertex);
  const keeps = (part: Wall) => dot(sub(pointAt(part.path, 0.5), vertex), dir) > 0;
  const part = keeps(s.a) ? s.a.id : keeps(s.b) ? s.b.id : s.a.id;
  return wallIds.map((id) => (id === s.w.id ? part : id)) as [Id, Id];
}

/** Kóty původní stěny: odkazy podle části a kótovací čára tam, kde ležela před rozdělením. */
function dimensions(before: Model, m: Model, s: SplitParts): Model {
  const next = Object.values(m.dimensions).flatMap((d): Dimension[] => {
    const old = before.dimensions[d.id];
    if (!old || !dimensionWallIds(old).includes(s.w.id)) return [];
    if (d.kind === 'length') return splitLength(before, m, d, s);
    const moved: Dimension =
      d.kind === 'angular'
        ? { ...d, wallIds: angular(before, d.wallIds, s) }
        : { ...d, refs: [dimRef(d.refs[0], s), dimRef(d.refs[1], s)] };
    const line = dimensionLine(before, old);
    return [line ? withLineThrough(m, moved, line.start) : moved];
  });
  return putDimensions(m, next);
}

/** Místa, kde lomená čára řezu protíná původní stěnu. */
function cutPoints(m: Model, sectionId: Id, s: SplitParts): Vec2[] {
  const pts = m.sections[sectionId]?.points ?? [];
  return pts.slice(1).flatMap((q, i) => {
    const p = pts[i] as Vec2;
    const seg = { kind: 'line', start: p, end: q } as const;
    return intersect(carrierOf(seg), carrierOf(s.w.path)).filter(
      (x) => nearestOnPath(seg, x).distance < 1 && nearestOnPath(s.w.path, x).distance < 1,
    );
  });
}

/** Protíná čára řezu novou část (a ne první)? Pohled, který stěnu neprotíná, zůstává u první. */
function cutsB(m: Model, sectionId: Id, s: SplitParts): boolean {
  const hits = cutPoints(m, sectionId, s);
  return hits.length > 0 && hits.every((x) => onB(s, x));
}

/** Kóta boku stěny v pohledu: levý (pravý) kraj na výkrese má ta část, která sahá víc doleva (doprava). */
function sideRef(m: Model, sectionId: Id, ref: SectionDimRef, s: SplitParts): SectionDimRef | null {
  if (ref.kind !== 'side' || ref.elementId !== s.w.id || (ref.side !== 'left' && ref.side !== 'right'))
    return null;
  const section = m.sections[sectionId];
  if (!section || cutPoints(m, sectionId, s).length) return null;
  const f = sectionFrame({ ...section, depth: null });
  const right = ref.side === 'right';
  const reach = (w: Wall) => {
    const us = [0, 0.25, 0.5, 0.75, 1].map((t) => toFrame(f, pointAt(w.path, t)).u);
    return right ? Math.max(...us) : -Math.min(...us);
  };
  return reach(s.b) > reach(s.a) ? { ...ref, elementId: s.b.id } : ref;
}

/** Značka typu, popisy skladby a výškové kóty: podle místa, kde leží (půdorys), nebo kudy vede řez. */
function annotations(m: Model, s: SplitParts): Model {
  const id = s.w.id;
  const cut = new Map<Id, boolean>();
  const inB = (sectionId: Id) =>
    cut.get(sectionId) ?? cut.set(sectionId, cutsB(m, sectionId, s)).get(sectionId);
  const to = <T extends Ref>(ref: T, sectionId: Id): T =>
    ref.elementId === id && inB(sectionId) ? { ...ref, elementId: s.b.id } : ref;
  return {
    ...m,
    wallTags: mapRec(m.wallTags, (t) => {
      if (t.wallId !== id) return t;
      const at = stationAt(s.w.path, t.position * pathLength(s.w.path)).point;
      const part = onB(s, at) ? s.b : s.a;
      const position = Math.max(0, Math.min(1, lengthAt(part.path, at) / pathLength(part.path)));
      return { ...t, wallId: part.id, position };
    }),
    compositionTags: mapRec(m.compositionTags, (t) =>
      t.elementId === id && inB(t.sectionId) ? { ...t, elementId: s.b.id } : t,
    ),
    levelDims: mapRec(m.levelDims, (d) => ({ ...d, ref: to(d.ref, d.sectionId) })),
    sectionDims: mapRec(m.sectionDims, (d) => {
      const at = (r: SectionDimRef) => sideRef(m, d.sectionId, r, s) ?? to(r, d.sectionId);
      return { ...d, a: at(d.a), b: at(d.b) };
    }),
    planLevelDims: mapRec(m.planLevelDims, (d) =>
      d.anchor?.wallId === id && d.anchor.end === 'end'
        ? { ...d, anchor: { ...d.anchor, wallId: s.b.id } }
        : d,
    ),
  };
}

/**
 * Prvky, které se o stěnu opírají. Hrana desky navázaná na stěnu dostane obě části. Pozednice ležela na koruně celé
 * stěny – zůstane na místě jako volný trám (vazba by ji zkrátila na první část). Zakončení trámu ke stěně
 * přejde na část, u které konec trámu leží.
 */
function leaning(el: Element, s: SplitParts): Element {
  const id = s.w.id;
  if (el.category === 'slab') {
    // Hrana na původní stěně nese obě části (deska-sleduje-stěny 3.2 bod 8); tvar dává první část.
    if (!el.edges?.some((e) => e.link?.wallIds.includes(id))) return el;
    const edges = el.edges.map((e) =>
      e.link?.wallIds.includes(id)
        ? { ...e, link: { ...e.link, wallIds: after(e.link.wallIds, id, s.b.id) } }
        : e,
    );
    return { ...el, edges };
  }
  if (el.category !== 'beam') return el;
  const cut = <T extends Ref>(c: T | undefined, end: Vec2): T | undefined =>
    c && c.elementId === id && onB(s, end) ? { ...c, elementId: s.b.id } : c;
  const startCut = cut(el.startCut, el.start);
  const endCut = cut(el.endCut, el.end);
  const free = el.place?.kind === 'wall' && el.place.wallId === id;
  if (!free && startCut === el.startCut && endCut === el.endCut) return el;
  return { ...(free ? dropPlace(el) : el), ...(startCut && { startCut }), ...(endCut && { endCut }) };
}

/**
 * Přepis povrchu a počátek spárořezu na líci původní stěny platí pro obě části; vzdálené čelo jde s novou.
 * Dělení líce (divisions) rozdělí podle místa `covering/split-regions.ts`.
 */
function coverings(room: Room, s: SplitParts): Room {
  const c = room.coverings;
  if (!c) return room;
  const split = <T>(rec: Readonly<Record<string, T>> | undefined): Record<string, T> | undefined => {
    if (!rec || !Object.keys(rec).some((k) => k.startsWith(`${s.w.id}:`))) return undefined;
    return Object.fromEntries(
      Object.entries(rec).flatMap(([k, v]) => {
        const [wallId, rest = ''] = k.split(':');
        if (wallId !== s.w.id) return [[k, v]];
        // Klíč části nebo plochy má za stranou příponu (`W:end/r0z1p0`, `W:ref#p1/p0`).
        const side = rest.split(/[/#]/)[0];
        return side === 'end'
          ? [[`${s.b.id}:${rest}`, v]]
          : side === 'start'
            ? [[k, v]]
            : [
                [k, v],
                [`${s.b.id}:${rest}`, v],
              ];
      }),
    );
  };
  const wallOverrides = split(c.wallOverrides);
  const tileOrigins = split(c.tileOrigins);
  if (!wallOverrides && !tileOrigins) return room;
  return {
    ...room,
    coverings: {
      ...c,
      ...(wallOverrides && { wallOverrides }),
      ...(tileOrigins && { tileOrigins }),
    },
  };
}

/**
 * Model po rozdělení (`m` už má obě části, přepojená napojení a otvory): navázané prvky a anotace u správné
 * části a na svém místě. `before` = model před příkazem.
 */
export function rehostAfterSplit(before: Model, m: Model, s: SplitParts): Model {
  const out = splitFooting(
    before,
    annotations(dimensions(before, groups(m, s), s), s),
    s.w.id,
    s.b.id,
    s.newId,
  );
  const mid = (pts: readonly Vec2[]) => pts[Math.floor(pts.length / 2)] ?? pts[0];
  return {
    ...out,
    elements: mapRec(out.elements, (el) => leaning(el, s)),
    stairs: mapRec(out.stairs, (st) => {
      const p = st.wallId === s.w.id ? mid(st.points) : undefined;
      return p && onB(s, p) ? { ...st, wallId: s.b.id } : st;
    }),
    rooms: mapRec(out.rooms, (r) => coverings(r, s)),
  };
}
