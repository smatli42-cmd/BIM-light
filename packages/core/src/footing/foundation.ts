// Základy projektu spočítané z modelu – jediné místo, ze kterého berou půdorys, řez, 3D, objem i výkop
// (návrh základů, kap. 8). Výška se rozdělí na pásy podle všech částí všech základů, v každém pásu se pasy
// spojí (strips.ts) a rozdělí beze zbytku a bez překryvu; součet dílů = sloučený obrys.
import { difference, polygonsArea, unionAll, unionRings, type PlanePolygon } from '../covering/polygon.ts';
import type { Path, PathEnd, Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import type { Wall } from '../wall/types.ts';
import { footingRange, partLevels, type FootingRange, type PartLevel } from './levels.ts';
import {
  allFootings,
  footingBase,
  footingValues,
  hostWallOf,
  ownWidth,
  type FootingValues,
} from './resolve.ts';
import { cleanRing, snapRing } from './rings.ts';
import { stripShapes, type StripAt, type StripEnd, type StripInput } from './strips.ts';
import type { Footing, FootingPart, FootingType, FootingWidth } from './types.ts';

/** Těleso části základu: svislý hranol mezi `z0` a `z1` (mm nad ±0,000). */
export interface FootingBody {
  readonly footingId: Id;
  readonly part: FootingPart;
  readonly z0: number;
  readonly z1: number;
  readonly shape: readonly PlanePolygon[];
}

export interface FootingSolved {
  readonly footing: Footing;
  readonly type: FootingType;
  readonly values: FootingValues;
  readonly wall: Wall | null;
  /** Šířka nosné vrstvy, ze které se počítají části (mm). */
  readonly hostWidth: number;
  /** Čára středu nosné vrstvy, od které se měří osa a odsazení částí. */
  readonly base: Path;
  /** Na které straně osy je vnější líc stěny: 1 = vlevo, −1 = vpravo. */
  readonly outward: 1 | -1;
  /** Podlaha podlaží nad ±0,000 (mm). */
  readonly floor: number;
  readonly range: FootingRange;
  readonly parts: readonly PartLevel[];
  /** O kolik je pas vyšší, protože bednění nevyšlo na modul (mm). */
  readonly rest: number;
  /** Šířka každé části (mm) podle jejího id. */
  readonly widths: Readonly<Record<Id, number>>;
  readonly bodies: readonly FootingBody[];
  /** Části z betonu (podle kategorie materiálu); podsyp a izolace se do betonu nepočítají. */
  readonly concreteParts: ReadonlySet<Id>;
  readonly ends: Readonly<Record<PathEnd, StripEnd>>;
  /** Čára středu pasu mezi konci (v základové spáře). */
  readonly axis: Path;
}

const isConcrete = (m: Model, p: FootingPart): boolean =>
  !p.formwork && m.materials[p.materialId]?.category === 'Beton a potěry';

interface Prepared {
  readonly footing: Footing;
  readonly input: StripInput;
  readonly range: FootingRange;
  readonly parts: readonly PartLevel[];
  readonly rest: number;
}

function prepare(m: Model, f: Footing): Prepared[] {
  const type = m.footingTypes[f.typeId];
  if (!type) return [];
  const values = footingValues(type, f);
  const wall = hostWallOf(m, f);
  const base = footingBase(m, f, wall);
  if (!base) return [];
  const range = footingRange(m, f, values, base, wall);
  const lv = partLevels(type, range.top, range.bottom);
  return [{ footing: f, input: { id: f.id, type, values, base, wall }, range, ...lv }];
}

/** Šířka části ve výšce `z`; stupňovitá část má v horní polovině užší stupeň. */
function widthAt(p: PartLevel, z: number): FootingWidth {
  const { profile, topWidth, width } = p.part;
  return profile === 'step' && topWidth && z > (p.z0 + p.z1) / 2 ? topWidth : width;
}

const breaks = (p: PartLevel) => (p.part.profile === 'step' ? [p.z0, (p.z0 + p.z1) / 2, p.z1] : [p.z0, p.z1]);

const same = (a: readonly PlanePolygon[], b: readonly PlanePolygon[]) =>
  JSON.stringify(a) === JSON.stringify(b);

/** Díly jednoho pásu bez překryvu: co už patří dřívějšímu základu, další nemá (styk bez napojení). */
function disjoint(rings: readonly (readonly (readonly Vec2[])[])[]): PlanePolygon[][] {
  const own = rings.map((r) => r.map((outer) => ({ outer, holes: [] })));
  const total = polygonsArea(unionRings(rings.flat()));
  if (Math.abs(own.reduce((s, o) => s + polygonsArea(o), 0) - total) < 100) return own;
  return own.map((o, i) => difference(o, rings.slice(0, i).flat()));
}

function solveBand(m: Model, list: readonly Prepared[], z0: number, z1: number) {
  const mid = (z0 + z1) / 2;
  const at = list.map((p) => p.parts.find((x) => x.z0 < mid && x.z1 > mid) ?? null);
  const strips = list.map(({ input }, i): StripAt => {
    const part = at[i];
    const width = part ? widthAt(part, mid) : null;
    return { input, width };
  });
  const shapes = stripShapes(m, strips);
  const polys = disjoint(shapes.map((s) => s.rings.map((r) => cleanRing(snapRing(r)))));
  return { z0, z1, at, shapes, polys };
}

function build(m: Model): FootingSolved[] {
  const list = allFootings(m).flatMap((f) => prepare(m, f));
  const zs = [...new Set(list.flatMap((p) => p.parts.flatMap(breaks)))].sort((a, b) => b - a);
  const bands = zs.slice(1).map((z0, i) => solveBand(m, list, z0, zs[i] as number));
  return list.map((p, i) => {
    const bodies: FootingBody[] = [];
    for (const b of bands) {
      const part = b.at[i]?.part;
      const shape = b.polys[i] ?? [];
      if (!part || !shape.length) continue;
      const last = bodies[bodies.length - 1];
      // Pás rozdělený jen kvůli jinému základu se zase spojí.
      if (last && last.part === part && last.z0 === b.z1 && same(last.shape, shape))
        bodies[bodies.length - 1] = { ...last, z0: b.z0 };
      else bodies.push({ footingId: p.footing.id, part, z0: b.z0, z1: b.z1, shape });
    }
    const low = [...bands].reverse().find((b) => b.at[i])?.shapes[i];
    const { type, values, wall, base } = p.input;
    return {
      footing: p.footing,
      type,
      values,
      wall,
      hostWidth: base.width,
      base: base.path,
      outward: base.outward,
      floor: m.storeys[p.footing.storeyId]?.elevation ?? 0,
      range: p.range,
      parts: p.parts,
      rest: p.rest,
      widths: Object.fromEntries(type.parts.map((x) => [x.id, ownWidth(type, values, base.width, x.width)])),
      bodies,
      concreteParts: new Set(type.parts.filter((x) => isConcrete(m, x)).map((x) => x.id)),
      ends: low?.ends ?? { start: 'free', end: 'free' },
      axis: low?.axis ?? base.path,
    };
  });
}

/** Základy projektu; drží se podle modelu (neměnný), při pohybu myši se nepočítají. */
export const foundation = modelMemo(() => '', build);

export const solvedFooting = (m: Model, id: Id): FootingSolved | null =>
  foundation(m).find((s) => s.footing.id === id) ?? null;

/** Sloučený obrys těles (jedna plocha z dílů, i s dírami). */
export function mergedOutline(bodies: readonly Pick<FootingBody, 'shape'>[]): PlanePolygon[] {
  const all = bodies.flatMap((b) => b.shape);
  const plain = unionRings(all.filter((p) => !p.holes.length).map((p) => p.outer));
  const merged = all.filter((p) => p.holes.length).reduce((acc, p) => unionAll(acc, [p]), plain);
  return merged.map((p) => ({ outer: cleanRing(p.outer), holes: p.holes.map((h) => cleanRing(h)) }));
}
