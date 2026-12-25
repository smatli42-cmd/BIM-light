// Základy projektu spočítané z modelu – jediné místo, ze kterého berou půdorys, řez, 3D, objem i výkop
// (návrh základů, kap. 8). Výška se rozdělí na pásy podle všech částí všech základů, v každém pásu se pasy
// spojí (strips.ts), patky přidají svůj obrys (pads.ts) a plocha se rozdělí beze zbytku a bez překryvu; součet
// dílů = sloučený obrys. Patky schodiště (díly schodiště) mají své místo napřed.
import type { Beam } from '../beam/types.ts';
import { difference, polygonsArea, unionAll, unionRings, type PlanePolygon } from '../covering/polygon.ts';
import { pointAt, type Path, type PathEnd, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model, Status } from '../model/types.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import type { Wall } from '../wall/types.ts';
import { footingRange, partLevels, wallStand, type FootingRange, type PartLevel } from './levels.ts';
import { isPad, padAxis, padGeometry, padRing, postFoot, type PadGeometry } from './pads.ts';
import {
  allFootings,
  footingBase,
  footingValues,
  hostOf,
  ownWidth,
  type FootingBase,
  type FootingValues,
} from './resolve.ts';
import { cleanRing, snapRing } from './rings.ts';
import { groundPads, type GroundPad } from './stair-pads.ts';
import { stripShapes, type StripAt, type StripEnd, type StripShape } from './strips.ts';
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
  /** Stěna nad pasem, sloupek nad patkou; samostatný základ nemá ani jedno. */
  readonly wall: Wall | null;
  readonly post: Beam | null;
  /** Střed, natočení a rozměry patky; pas ji nemá. */
  readonly pad: PadGeometry | null;
  /** Šířka nosné vrstvy, ze které se počítají části pasu (mm). */
  readonly hostWidth: number;
  /** Čára středu nosné vrstvy, od které se měří osa a odsazení částí; u patky její středová čára. */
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
  readonly type: FootingType;
  readonly values: FootingValues;
  readonly wall: Wall | null;
  readonly post: Beam | null;
  readonly pad: PadGeometry | null;
  readonly base: FootingBase;
  readonly range: FootingRange;
  readonly parts: readonly PartLevel[];
  readonly rest: number;
}

function prepare(m: Model, f: Footing): Prepared[] {
  const type = m.footingTypes[f.typeId];
  if (!type) return [];
  const values = footingValues(type, f);
  const host = hostOf(m, f);
  const wall = host?.category === 'wall' ? host : null;
  const post = host?.category === 'beam' ? host : null;
  if (isPad(type)) {
    const pad = padGeometry(m, f, type, values, post);
    if (!pad) return [];
    const stand = { at: pad.at, foot: post ? postFoot(m, post).z : null };
    const range = footingRange(m, f, type, values, stand);
    const base: FootingBase = { path: padAxis(pad), width: 0, outward: 1 };
    const lv = partLevels(type, range.top, range.bottom);
    return [{ footing: f, type, values, wall: null, post, pad, base, range, ...lv }];
  }
  const base = footingBase(m, f, wall);
  if (!base) return [];
  const range = footingRange(m, f, type, values, wallStand(m, pointAt(base.path, 0.5), wall));
  const lv = partLevels(type, range.top, range.bottom);
  return [{ footing: f, type, values, wall, post: null, pad: null, base, range, ...lv }];
}

/** Horní polovina stupňovité části (užší stupeň). */
const inStep = (p: PartLevel, z: number) => p.part.profile === 'step' && z > (p.z0 + p.z1) / 2;

/** Šířka části ve výšce `z`. */
const widthAt = (p: PartLevel, z: number): FootingWidth => (inStep(p, z) && p.part.topWidth) || p.part.width;

const breaks = (p: PartLevel) => (p.part.profile === 'step' ? [p.z0, (p.z0 + p.z1) / 2, p.z1] : [p.z0, p.z1]);

const same = (a: readonly PlanePolygon[], b: readonly PlanePolygon[]) =>
  JSON.stringify(a) === JSON.stringify(b);

type Rings = readonly (readonly Vec2[])[];

/**
 * Díly jednoho pásu bez překryvu: co už patří dřívějšímu základu, další nemá (styk bez napojení). Bouraný základ
 * novému beton nebere a naopak – nikdy nestojí vedle sebe (stejně jako bouraná a nová stěna).
 */
function disjoint(rings: readonly Rings[], status: readonly Status[]): PlanePolygon[][] {
  const own = rings.map((r) => r.map((outer) => ({ outer, holes: [] })));
  const total = polygonsArea(unionRings(rings.flat()));
  if (Math.abs(own.reduce((s, o) => s + polygonsArea(o), 0) - total) < 100) return own;
  const together = (i: number) => (_r: Rings, j: number) =>
    j < i && canJoinStatus(status[i] ?? 'new', status[j] ?? 'new');
  return own.map((o, i) => difference(o, rings.filter(together(i)).flat()));
}

interface Band {
  readonly z0: number;
  readonly z1: number;
  readonly at: readonly (PartLevel | null)[];
  /** Tvary pasů (patka má null) a díly bez překryvu v pořadí základů. */
  readonly shapes: readonly (StripShape | null)[];
  readonly polys: readonly (readonly PlanePolygon[])[];
}

function solveBand(
  m: Model,
  list: readonly Prepared[],
  taken: readonly GroundPad[],
  z0: number,
  z1: number,
): Band {
  const mid = (z0 + z1) / 2;
  const at = list.map((p) => p.parts.find((x) => x.z0 < mid && x.z1 > mid) ?? null);
  const strips = list.flatMap((p, i): StripAt[] => {
    const part = at[i];
    const { type, values, base, wall, footing: f } = p;
    if (p.pad) return [];
    const { id, storeyId, status, variant } = f;
    const own = { id, storeyId, status, variant, free: f.place.on === 'line' };
    const input = { ...own, type, values, base, wall };
    return [{ input, width: part ? widthAt(part, mid) : null }];
  });
  const byId = new Map(stripShapes(m, strips).map((s) => [s.id, s]));
  const shapes = list.map((p) => byId.get(p.footing.id) ?? null);
  const rings = list.map((p, i): Rings => {
    const part = at[i];
    if (!p.pad) return shapes[i]?.rings ?? [];
    return part ? [padRing(p.pad, part.part, inStep(part, mid))] : [];
  });
  const first = taken.filter((p) => p.bottom < mid && p.top > mid);
  const clean = [...first.map((p) => [p.outline]), ...rings].map((r) => r.map((x) => cleanRing(snapRing(x))));
  const status = [...first.map((p) => p.status), ...list.map((p) => p.footing.status)];
  return { z0, z1, at, shapes, polys: disjoint(clean, status).slice(first.length) };
}

/** Tělesa základu z pásů; pás rozdělený jen kvůli jinému základu se zase spojí. */
function bodiesOf(id: Id, i: number, bands: readonly Band[]): FootingBody[] {
  const bodies: FootingBody[] = [];
  for (const b of bands) {
    const part = b.at[i]?.part;
    const shape = b.polys[i] ?? [];
    if (!part || !shape.length) continue;
    const last = bodies[bodies.length - 1];
    if (last && last.part === part && last.z0 === b.z1 && same(last.shape, shape))
      bodies[bodies.length - 1] = { ...last, z0: b.z0 };
    else bodies.push({ footingId: id, part, z0: b.z0, z1: b.z1, shape });
  }
  return bodies;
}

const widthsOf = (p: Prepared): Record<Id, number> =>
  Object.fromEntries(
    p.type.parts.map((x) => [
      x.id,
      p.pad ? (p.pad.sizes[x.id]?.width ?? 0) : ownWidth(p.type, p.values, p.base.width, x.width),
    ]),
  );

function build(m: Model): FootingSolved[] {
  // Pasy první, patky až za nimi: v průniku drží beton pas.
  const all = allFootings(m).flatMap((f) => prepare(m, f));
  const list = [...all.filter((p) => !p.pad), ...all.filter((p) => p.pad)];
  if (!list.length) return [];
  const taken = groundPads(m).filter((p) => p.status !== 'demolished');
  const own = list.flatMap((p) => p.parts.flatMap(breaks));
  const [low, high] = [Math.min(...own), Math.max(...own)];
  const other = taken.flatMap((p) => [p.bottom, p.top]).filter((z) => z > low && z < high);
  const zs = [...new Set([...own, ...other])].sort((a, b) => b - a);
  const bands = zs.slice(1).map((z0, i) => solveBand(m, list, taken, z0, zs[i] as number));
  return list.map((p, i): FootingSolved => {
    const deep = [...bands].reverse().find((b) => b.at[i])?.shapes[i];
    const { base, ...rest } = p;
    return {
      ...rest,
      hostWidth: base.width,
      base: base.path,
      outward: base.outward,
      floor: m.storeys[p.footing.storeyId]?.elevation ?? 0,
      widths: widthsOf(p),
      bodies: bodiesOf(p.footing.id, i, bands),
      concreteParts: new Set(p.type.parts.filter((x) => isConcrete(m, x)).map((x) => x.id)),
      ends: deep?.ends ?? { start: 'free', end: 'free' },
      axis: deep?.axis ?? base.path,
    };
  });
}

/** Základy projektu; drží se podle modelu (neměnný), při pohybu myši se nepočítají. */
export const foundation = modelMemo(() => '', build);

/** Stěna nebo sloupek nad základem. */
export const hostIdOf = (s: FootingSolved): Id | null => s.wall?.id ?? s.post?.id ?? null;

export const solvedFooting = (m: Model, id: Id): FootingSolved | null =>
  foundation(m).find((s) => s.footing.id === id) ?? null;

/** Základ, který celý leží v jiných: výšku má, ale beton v průniku patří dřívějšímu základu, takže nemá tvar. */
export const isBuried = (s: FootingSolved): boolean => !s.bodies.length && s.range.top > s.range.bottom;

/** Důvod, proč takový pas nevznikne (řádek okna Založit pod stěnami i hláška příkazu). */
export const BURIED_WHY = 'celý by ležel v jiném základu';

/** Sloučený obrys těles (jedna plocha z dílů, i s dírami). */
export function mergedOutline(bodies: readonly Pick<FootingBody, 'shape'>[]): PlanePolygon[] {
  const all = bodies.flatMap((b) => b.shape);
  const plain = unionRings(all.filter((p) => !p.holes.length).map((p) => p.outer));
  const merged = all.filter((p) => p.holes.length).reduce((acc, p) => unionAll(acc, [p]), plain);
  return merged.map((p) => ({ outer: cleanRing(p.outer), holes: p.holes.map((h) => cleanRing(h)) }));
}
