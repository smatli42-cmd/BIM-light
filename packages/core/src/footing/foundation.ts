// Základy projektu spočítané z modelu – jediné místo, ze kterého berou půdorys, řez, 3D, objem i výkop
// (návrh základů, kap. 8). Výška se rozdělí na pásy podle všech částí všech základů (bands.ts), součet dílů = sloučený
// obrys. Patky schodiště (díly schodiště) mají své místo napřed, prostupy se odečtou z hotových těles (openings.ts).
import type { Beam } from '../beam/types.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import { maxOf, minOf, type Path, type PathEnd } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import { NOT_BUILT, ROOM_PARTS, sameParts } from '../memo/model-parts.ts';
import { countWork } from '../memo/work-counts.ts';
import type { Model } from '../model/types.ts';
import type { Wall } from '../wall/types.ts';
import { solveCovers } from './cover.ts';
import { bodiesOf, breaks, footOf, solveBands, type Band } from './bands.ts';
import type { FootingRange, PartLevel } from './levels.ts';
import { solveOpenings, withoutOpenings, type SolvedOpening } from './openings.ts';
import type { FootingBody } from './outline.ts';
import type { PadGeometry } from './pads.ts';
import { isConcrete, prepared, stripExtents, type Prepared, type StripExtent } from './prepare.ts';
import { ownWidth, type FootingValues } from './resolve.ts';
import type { StackCell, StackSegment } from './stack.ts';
import { groundPads } from './stair-pads.ts';
import type { StripEnd } from './strips.ts';
import type { Footing, FootingType } from './types.ts';

export { mergedOutline, type FootingBody } from './outline.ts';
export type { StripExtent } from './prepare.ts';
export type { SolvedOpening } from './openings.ts';

/** Úsek pasu mezi odskoky (mm od začátku pasu); `foot` = obrys v jeho základové spáře. */
export interface FootingSegment extends StackSegment {
  readonly foot: readonly PlanePolygon[];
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
  /** Tělesa bez odečtu prostupů: obrysy v půdorysu, výřez v desce, bednění boků. */
  readonly bodies: readonly FootingBody[];
  /** Tělesa po odečtu prostupů: objem, výkaz a 3D (bez prostupů tatáž). */
  readonly net: readonly FootingBody[];
  /** Vrstvy izolace základu od pasu po spodek stěny (cover.ts); bez izolace prázdné. */
  readonly cover: readonly FootingBody[];
  /** Začátek a délka pasu s odskoky nebo prostupy (pro ostatní `stripExtentOf`). */
  readonly extent: StripExtent | null;
  /** Úseky se stejnou základovou spárou; bez odskoků jeden. */
  readonly segments: readonly FootingSegment[];
  /** Díly po délce (mm od začátku pasu) u pasu s odskoky nebo prostupy; ostatní mají `parts` po celé délce. */
  readonly cells: readonly StackCell[] | null;
  /** Kde se podél čáry středu mění skladba pasu s odskoky (mm od jejího začátku). */
  readonly joints: readonly number[];
  readonly openings: readonly SolvedOpening[];
  /** Části z betonu (podle kategorie materiálu); podsyp a izolace se do betonu nepočítají. */
  readonly concreteParts: ReadonlySet<Id>;
  readonly ends: Readonly<Record<PathEnd, StripEnd>>;
  /** Čára středu pasu mezi konci (v základové spáře). */
  readonly axis: Path;
}

const widthsOf = (p: Prepared): Record<Id, number> =>
  Object.fromEntries(
    p.type.parts.map((x) => [
      x.id,
      p.pad ? (p.pad.sizes[x.id]?.width ?? 0) : ownWidth(p.type, p.values, p.base.width, x.width),
    ]),
  );

/** Úseky pasu; základ bez odskoků má jeden od začátku do konce (délku zná, jen když ji něco měří). */
function segmentsOf(p: Prepared, i: number, bands: readonly Band[]): FootingSegment[] {
  const { range, parts, rest } = p;
  const all = p.stack?.segments ?? [
    { from: 0, to: p.extent?.length ?? 0, bottom: range.bottom, parts, rest },
  ];
  return all.map((x, k) => ({ ...x, foot: footOf(i, k, x.bottom, bands) }));
}

function build(m: Model): FootingSolved[] {
  countWork('foundation');
  const list = prepared(m);
  if (!list.length) return [];
  const taken = groundPads(m).filter((p) => p.status !== 'demolished');
  const own = list.flatMap(breaks);
  const [low, high] = [minOf(own), maxOf(own)];
  const other = taken.flatMap((p) => [p.bottom, p.top]).filter((z) => z > low && z < high);
  const zs = [...new Set([...own, ...other])].sort((a, b) => b - a);
  const bands = zs.slice(1).flatMap((z0, i) => solveBands(m, list, taken, z0, zs[i] as number));
  const covers = solveCovers(m, list);
  return list.map((p, i): FootingSolved => {
    const deep = [...bands].reverse().find((b) => b.items.some((x) => x.index === i))?.shapes[i];
    const { base, stack, ...rest } = p;
    const floor = m.storeys[p.footing.storeyId]?.elevation ?? 0;
    const bodies = bodiesOf(p.footing.id, i, bands);
    const openings = solveOpenings(p, floor, bodies);
    return {
      ...rest,
      hostWidth: base.width,
      base: base.path,
      outward: base.outward,
      floor,
      widths: widthsOf(p),
      bodies,
      net: withoutOpenings(bodies, openings),
      cover: covers.get(p.footing.id) ?? [],
      segments: segmentsOf(p, i, bands),
      cells: stack?.cells ?? null,
      joints: stack?.cells.slice(1).map((c) => c.from + (p.extent?.start ?? 0)) ?? [],
      openings,
      concreteParts: new Set(p.type.parts.filter((x) => isConcrete(m, x)).map((x) => x.id)),
      ends: deep?.ends ?? { start: 'free', end: 'free' },
      axis: deep?.axis ?? base.path,
    };
  });
}

const solved = modelMemo(() => '', build);

/** Základy na kótách, nábytku ani místnostech nezávisí (fronta ZK-1; hlídá foundation-memo.test.ts). */
const groundModel = sameParts([...NOT_BUILT, ...ROOM_PARTS]);

/** Základy projektu; drží se podle stavby (model je neměnný), při pohybu myši se nepočítají. */
export const foundation = (m: Model): readonly FootingSolved[] => solved(groundModel(m));

/** Stěna nebo sloupek nad základem. */
export const hostIdOf = (s: FootingSolved): Id | null => s.wall?.id ?? s.post?.id ?? null;

export const solvedFooting = (m: Model, id: Id): FootingSolved | null =>
  foundation(m).find((s) => s.footing.id === id) ?? null;

/** Základ, který celý leží v jiných: výšku má, ale beton v průniku patří dřívějšímu základu, takže nemá tvar. */
export const isBuried = (s: FootingSolved): boolean => !s.bodies.length && s.range.top > s.range.bottom;

/** Důvod, proč takový pas nevznikne (řádek okna Založit pod stěnami i hláška příkazu). */
export const BURIED_WHY = 'celý by ležel v jiném základu';

const extents = modelMemo(
  () => '',
  (m: Model) => stripExtents(m, prepared(m)),
);

/** Začátek a délka pasu – od čeho se měří odskoky a prostupy; patka je nemá. */
export const stripExtentOf = (m: Model, s: FootingSolved): StripExtent | null =>
  s.pad ? null : (s.extent ?? extents(m).get(s.footing.id) ?? null);

/** Nejhlubší a nejmělčí základová spára (mm nad ±0,000). */
export const soleOf = (s: FootingSolved): { readonly low: number; readonly high: number } => {
  const all = s.segments.map((x) => x.bottom);
  return { low: Math.min(...all), high: Math.max(...all) };
};
