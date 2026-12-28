// Základy po výškových pásech (návrh základů, kap. 8): v pásu se pasy spojí (strips.ts), patky přidají svůj obrys
// a plocha se rozdělí beze zbytku a bez překryvu. Pas s odskoky má v pásu víc kusů po délce (stack.ts).
import { difference, polygonsArea, unionRings, type PlanePolygon } from '../covering/polygon.ts';
import { arcData, gridCount, withGridCount, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { MAIN_MODEL, type Model } from '../model/types.ts';
import { variantKey } from '../style/conditions.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import { taperOf, type PartLevel } from './levels.ts';
import { joinedLoft, loftAt, loftGroups, loftOf, lofts, type Loft } from './loft.ts';
import { mergedOutline, type FootingBody } from './outline.ts';
import { padRing } from './pads.ts';
import { stripInput, type Prepared } from './prepare.ts';
import { mainWidth, ownWidth } from './resolve.ts';
import { cleanRing, snapRing } from './rings.ts';
import type { StackCell } from './stack.ts';
import type { GroundPad } from './stair-pads.ts';
import { stripShapes, WHOLE, type StripAt, type StripPiece, type StripShape } from './strips.ts';
import type { Footing, FootingWidth } from './types.ts';

/** Horní polovina stupňovité části (užší stupeň); oříznutý díl drží stupeň celé části. */
const inStep = (p: PartLevel, z: number) => p.part.profile === 'step' && z > stepOf(p);
const stepOf = (p: PartLevel) => p.step ?? (p.z0 + p.z1) / 2;

/** Šířka části ve výšce `z`. */
const widthAt = (p: PartLevel, z: number): FootingWidth => (inStep(p, z) && p.part.topWidth) || p.part.width;

/** Kde díl ve výšce `z` leží mezi dolním (0) a horním (1) obrysem části. */
function upAt(p: PartLevel, z: number): number {
  const s = taperOf(p);
  if (s) return Math.min(1, Math.max(0, (z - s.z0) / (s.z1 - s.z0)));
  return inStep(p, z) ? 1 : 0;
}

const levelsOf = (p: Prepared): PartLevel[] => [
  ...p.parts,
  ...(p.stack?.cells.flatMap((c) => c.parts) ?? []),
];

/** Výšky, ve kterých se skladba základu mění. */
export const breaks = (p: Prepared): number[] =>
  levelsOf(p).flatMap((x) => {
    if (x.part.profile === 'step') return [x.z0, stepOf(x), x.z1];
    const taper = taperOf(x);
    const inner = taper ? [taper.z0, taper.z1].filter((z) => z > x.z0 && z < x.z1) : [];
    return [x.z0, ...inner, x.z1];
  });

/** Je mezi výškami zkosení? Pak se pás počítá po kusech s rovnými boky. */
const isSloped = (list: readonly Prepared[], z: number): boolean =>
  list.some((p) => levelsOf(p).some((x) => x.z0 < z && x.z1 > z && upAt(x, z) > 0 && taperOf(x)));

const same = (a: readonly PlanePolygon[], b: readonly PlanePolygon[]) =>
  JSON.stringify(a) === JSON.stringify(b);

type Rings = readonly (readonly Vec2[])[];
type Owner = Pick<Footing, 'status' | 'variant'>;

/**
 * Díly jednoho pásu bez překryvu: co už patří dřívějšímu základu, další nemá (styk bez napojení). Bouraný základ
 * novému beton nebere a naopak – nikdy nestojí vedle sebe (stejně jako bouraná a nová stěna). Základ z varianty
 * nebere hlavnímu modelu ani jiné variantě, hlavní model bere variantě vždy (fronta ZAK-1).
 */
function disjoint(rings: readonly Rings[], owner: readonly Owner[]): PlanePolygon[][] {
  const own = rings.map((r) => r.map((outer) => ({ outer, holes: [] })));
  const total = polygonsArea(unionRings(rings.flat()));
  if (Math.abs(own.reduce((s, o) => s + polygonsArea(o), 0) - total) < 100) return own;
  const takes = (j: number, i: number): boolean => {
    const [a, b] = [owner[j], owner[i]];
    if (!a || !b || i === j || !canJoinStatus(a.status, b.status)) return false;
    if (a.variant.kind === 'main' && b.variant.kind === 'variant') return true;
    return j < i && variantKey(a.variant) === variantKey(b.variant);
  };
  const together = (i: number) => (_r: Rings, j: number) => takes(j, i);
  return own.map((o, i) => difference(o, rings.filter(together(i)).flat()));
}

/** Díl jednoho základu v pásu: celý, nebo kus pasu mezi zlomy skladby. */
interface Item {
  readonly index: number;
  readonly level: PartLevel;
  readonly segment: number;
  readonly shape: readonly PlanePolygon[];
  /** Horní obrys zkoseného dílu; chybí = svislé boky. */
  readonly top?: readonly PlanePolygon[];
}

export interface Band {
  readonly z0: number;
  readonly z1: number;
  readonly items: readonly Item[];
  /** Tvary pasů v pořadí základů (patka má null). */
  readonly shapes: readonly (StripShape | null)[];
}

interface Piece extends StripPiece {
  readonly level: PartLevel | null;
  readonly segment: number;
}

const levelAt = (parts: readonly PartLevel[], z: number) => parts.find((x) => x.z0 < z && x.z1 > z) ?? null;

/** Kusy pasu v pásu; stejné sousední se spojí, jen dno úseku zůstane zvlášť (obrys spáry). */
function piecesOf(p: Prepared, z0: number, mid: number): Piece[] {
  const make = (parts: readonly PartLevel[], segment: number): Piece => {
    const level = levelAt(parts, mid);
    const top = level && taperOf(level) && level.part.topWidth;
    const taper = top && { top, t: upAt(level, mid) };
    return { ...WHOLE, level, segment, width: level && widthAt(level, mid), ...(taper && { taper }) };
  };
  const { stack, extent } = p;
  if (!stack || !extent) return [make(p.parts, 0)];
  const foot = (c: StackCell) => Math.abs((stack.segments[c.segment]?.bottom ?? 0) - z0) < 0.01;
  const out: Piece[] = [];
  let before: StackCell | null = null;
  for (const c of stack.cells) {
    const next = make(c.parts, c.segment);
    const last = out[out.length - 1];
    const split = !before || (before.segment !== c.segment && (foot(before) || foot(c)));
    if (
      last &&
      !split &&
      last.level?.part === next.level?.part &&
      last.width === next.width &&
      last.taper?.t === next.taper?.t
    ) {
      before = c;
      continue;
    }
    const at = extent.start + c.from;
    if (last) out[out.length - 1] = { ...last, to: at };
    out.push(last ? { ...next, from: at } : next);
    before = c;
  }
  return out;
}

interface Raw extends Omit<Item, 'shape'> {
  readonly rings: Rings;
}

/** Obrysy dílů jednoho základu před rozdělením ploch. */
function rawItems(
  p: Prepared,
  index: number,
  pieces: readonly Piece[],
  shape: StripShape | null,
  z: number,
): Raw[] {
  if (p.pad) {
    const level = levelAt(p.parts, z);
    return level ? [{ index, level, segment: 0, rings: [padRing(p.pad, level.part, upAt(level, z))] }] : [];
  }
  return pieces.flatMap(({ level, segment }, k) =>
    level ? [{ index, level, segment, rings: shape?.pieces[k] ?? [] }] : [],
  );
}

/** Pás s obrysy dílů ve výšce `mid`. */
function flatBand(
  m: Model,
  list: readonly Prepared[],
  taken: readonly GroundPad[],
  z0: number,
  z1: number,
  mid: number,
): Band {
  const pieces = list.map((p) => (p.pad ? [] : piecesOf(p, z0, mid)));
  const strips = list.flatMap((p, i): StripAt[] => {
    const input = stripInput(p);
    return input ? [{ input, pieces: pieces[i] ?? [] }] : [];
  });
  const byId = new Map(stripShapes(m, strips).map((s) => [s.id, s]));
  const shapes = list.map((p) => byId.get(p.footing.id) ?? null);
  const raw = list.flatMap((p, i) => rawItems(p, i, pieces[i] ?? [], shapes[i] ?? null, mid));
  const first = taken.filter((p) => p.bottom < mid && p.top > mid);
  const rings = [...first.map((p) => [p.outline]), ...raw.map((r) => r.rings)];
  const clean = rings.map((r) => r.map((x) => cleanRing(snapRing(x))));
  // Patky schodiště jsou jen z hlavního modelu (stair-pads.ts).
  const pads = first.map((p): Owner => ({ status: p.status, variant: MAIN_MODEL }));
  const owner = [...pads, ...raw.map((r) => (list[r.index] as Prepared).footing)];
  const polys = disjoint(clean, owner).slice(first.length);
  const items = raw.map(({ rings: _r, ...r }, i): Item => ({ ...r, shape: polys[i] ?? [] }));
  return { z0, z1, shapes, items };
}

/** Dílky kružnice společné všem výškám zkosení: podle největšího obloukového pasu; bez oblouku null. */
function arcGrid(list: readonly Prepared[]): number | null {
  const radii = list.flatMap(({ pad, base, type, values }) =>
    pad || base.path.kind !== 'arc'
      ? []
      : [arcData(base.path).radius + ownWidth(type, values, base.width, mainWidth(type, base.width))],
  );
  return radii.length ? gridCount(Math.max(...radii)) : null;
}

/** Pásy mezi výškami `z0` a `z1` shora dolů: rovný jeden, se zkosením tolik, kolikrát se tvar láme. */
export function solveBands(
  m: Model,
  list: readonly Prepared[],
  taken: readonly GroundPad[],
  z0: number,
  z1: number,
): Band[] {
  const mid = (z0 + z1) / 2;
  if (!isSloped(list, mid)) return [flatBand(m, list, taken, z0, z1, mid)];
  const grid = arcGrid(list);
  const known = new Map<number, Band>();
  const at = (z: number): Band => {
    const band = known.get(z) ?? withGridCount(grid, () => flatBand(m, list, taken, z0, z1, z));
    known.set(z, band);
    return band;
  };
  return loftGroups(z0, z1, (z) => at(z).items.map((x) => x.shape))
    .reverse()
    .map((g): Band => {
      const { shapes, items } = at((g.z0 + g.z1) / 2);
      const made = items.map((x, i) => {
        const { shape, top } = loftOf(g.z0, g.z1, g.low[i] ?? [], g.high[i] ?? []);
        return { ...x, shape, ...(top && { top }) };
      });
      return { z0: g.z0, z1: g.z1, shapes, items: made };
    });
}

/** Díly téže části v pásu jako jedno těleso; zkosené se může po výšce rozdělit. */
function partLofts(b: Band, items: readonly Item[]): Loft[] {
  const one = items[0] as Item;
  const { z0, z1 } = b;
  if (items.length < 2) return [{ z0, z1, shape: one.shape, ...(one.top && { top: one.top }) }];
  if (!items.some((x) => x.top)) return [{ z0, z1, shape: mergedOutline(items) }];
  const at = (z: number) => mergedOutline(items.map((x) => ({ shape: loftAt({ ...x, z0, z1 }, z) })));
  return lofts(z0, z1, at).reverse();
}

/** Těleso `low` a na něm `high` jako jedno, když boky pokračují. */
function stacked(low: Loft, high: Loft): Loft | null {
  if (low.top && high.top) return joinedLoft(low, high);
  return !low.top && !high.top && same(high.shape, low.shape) ? { ...high, z0: low.z0 } : null;
}

/** Tělesa základu z pásů; pás rozdělený jen kvůli jinému základu se zase spojí. */
export function bodiesOf(id: Id, i: number, bands: readonly Band[]): FootingBody[] {
  const bodies: FootingBody[] = [];
  for (const b of bands) {
    const own = b.items.filter((x) => x.index === i && x.shape.length);
    for (const part of new Set(own.map((x) => x.level.part))) {
      const items = own.filter((x) => x.level.part === part);
      for (const l of partLofts(b, items)) {
        const k = bodies.map((x) => x.part).lastIndexOf(part);
        const last = bodies[k];
        const one = last && last.z0 === l.z1 ? stacked(l, last) : null;
        if (one) bodies[k] = { footingId: id, part, ...one };
        else bodies.push({ footingId: id, part, ...l });
      }
    }
  }
  return bodies;
}

/** Dno úseku pasu: obrys v jeho základové spáře. */
export const footOf = (i: number, segment: number, bottom: number, bands: readonly Band[]): PlanePolygon[] =>
  bands
    .filter((b) => Math.abs(b.z0 - bottom) < 0.01)
    .flatMap((b) => b.items.filter((x) => x.index === i && x.segment === segment).flatMap((x) => x.shape));
