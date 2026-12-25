// Základy po výškových pásech (návrh základů, kap. 8): v pásu se pasy spojí (strips.ts), patky přidají svůj obrys
// a plocha se rozdělí beze zbytku a bez překryvu. Pas s odskoky má v pásu víc kusů po délce (stack.ts).
import { difference, polygonsArea, unionRings, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model, Status } from '../model/types.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import type { PartLevel } from './levels.ts';
import { mergedOutline, type FootingBody } from './outline.ts';
import { padRing } from './pads.ts';
import { stripInput, type Prepared } from './prepare.ts';
import { cleanRing, snapRing } from './rings.ts';
import type { StackCell } from './stack.ts';
import type { GroundPad } from './stair-pads.ts';
import { stripShapes, WHOLE, type StripAt, type StripPiece, type StripShape } from './strips.ts';
import type { FootingWidth } from './types.ts';

/** Horní polovina stupňovité části (užší stupeň); oříznutý díl drží stupeň celé části. */
const inStep = (p: PartLevel, z: number) => p.part.profile === 'step' && z > stepOf(p);
const stepOf = (p: PartLevel) => p.step ?? (p.z0 + p.z1) / 2;

/** Šířka části ve výšce `z`. */
const widthAt = (p: PartLevel, z: number): FootingWidth => (inStep(p, z) && p.part.topWidth) || p.part.width;

/** Výšky, ve kterých se skladba základu mění. */
export const breaks = (p: Prepared): number[] =>
  [...p.parts, ...(p.stack?.cells.flatMap((c) => c.parts) ?? [])].flatMap((x) =>
    x.part.profile === 'step' ? [x.z0, stepOf(x), x.z1] : [x.z0, x.z1],
  );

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

/** Díl jednoho základu v pásu: celý, nebo kus pasu mezi zlomy skladby. */
interface Item {
  readonly index: number;
  readonly level: PartLevel;
  readonly segment: number;
  readonly shape: readonly PlanePolygon[];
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
    return { ...WHOLE, level, segment, width: level && widthAt(level, mid) };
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
    if (last && !split && last.level?.part === next.level?.part && last.width === next.width) {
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
    return level ? [{ index, level, segment: 0, rings: [padRing(p.pad, level.part, inStep(level, z))] }] : [];
  }
  return pieces.flatMap(({ level, segment }, k) =>
    level ? [{ index, level, segment, rings: shape?.pieces[k] ?? [] }] : [],
  );
}

export function solveBand(
  m: Model,
  list: readonly Prepared[],
  taken: readonly GroundPad[],
  z0: number,
  z1: number,
): Band {
  const mid = (z0 + z1) / 2;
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
  const status = [...first.map((p) => p.status), ...raw.map((r) => list[r.index]?.footing.status ?? 'new')];
  const polys = disjoint(clean, status).slice(first.length);
  const items = raw.map(({ rings: _r, ...r }, i): Item => ({ ...r, shape: polys[i] ?? [] }));
  return { z0, z1, shapes, items };
}

/** Tělesa základu z pásů; pás rozdělený jen kvůli jinému základu se zase spojí. */
export function bodiesOf(id: Id, i: number, bands: readonly Band[]): FootingBody[] {
  const bodies: FootingBody[] = [];
  for (const b of bands) {
    const own = b.items.filter((x) => x.index === i && x.shape.length);
    for (const part of new Set(own.map((x) => x.level.part))) {
      const items = own.filter((x) => x.level.part === part);
      const shape = items.length > 1 ? mergedOutline(items) : (items[0]?.shape ?? []);
      const k = bodies.map((x) => x.part).lastIndexOf(part);
      const last = bodies[k];
      if (last && last.z0 === b.z1 && same(last.shape, shape)) bodies[k] = { ...last, z0: b.z0 };
      else bodies.push({ footingId: id, part, z0: b.z0, z1: b.z1, shape });
    }
  }
  return bodies;
}

/** Dno úseku pasu: obrys v jeho základové spáře. */
export const footOf = (i: number, segment: number, bottom: number, bands: readonly Band[]): PlanePolygon[] =>
  bands
    .filter((b) => Math.abs(b.z0 - bottom) < 0.01)
    .flatMap((b) => b.items.filter((x) => x.index === i && x.segment === segment).flatMap((x) => x.shape));
