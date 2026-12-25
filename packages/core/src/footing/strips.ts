// Půdorys pasů v jedné výšce (návrh základů 3.4): roh, T a kříž převezme pas z napojení stěn. Napojení se
// neprogramuje znovu – z částí základů vznikne pracovní model stěn s jednou vrstvou a stejnými vztahy a rohy
// spočítá junction/ (jeden mechanismus pro stěny i pasy). Základ, který v dané výšce není, dostane materiál
// bez priority, takže hlubší pas projde pod mělčím až na jeho vnější líc.
import {
  carrierOf,
  dist,
  endPoint,
  intersectNearest,
  nearestOnPath,
  offsetPath,
  pathLength,
  pointAt,
  splitPath,
  withGridCount,
  withEnd,
  type Path,
  type PathEnd,
  type Vec2,
} from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { endNode } from '../junction/nodes.ts';
import { wallJunction } from '../junction/wall.ts';
import type { Model, Status, VariantRef } from '../model/types.ts';
import { stationAt } from '../opening/along.ts';
import { wallGeometry } from '../wall/geometry.ts';
import type { Wall, WallType } from '../wall/types.ts';
import { stripRelations, stripKey } from './strip-joins.ts';
import { mainWidth, ownWidth, partSpan, topSpan, type FootingBase, type FootingValues } from './resolve.ts';
import type { FootingType, FootingWidth } from './types.ts';

/** Základ připravený pro výpočet půdorysu. */
export interface StripInput {
  readonly id: Id;
  readonly storeyId: Id;
  readonly status: Status;
  readonly variant: VariantRef;
  /** Pas po vlastní čáře – napojuje se podle polohy (free-joins.ts). */
  readonly free: boolean;
  readonly type: FootingType;
  readonly values: FootingValues;
  readonly base: FootingBase;
  readonly wall: Wall | null;
}

/**
 * Kus pasu po délce (mm od začátku čáry středu, krajní bez meze); `width` = šířka části ve výšce, null = základ
 * v této výšce není (napojení ho jen obejde).
 */
export interface StripPiece {
  readonly from: number;
  readonly to: number;
  readonly width: FootingWidth | null;
  /** Zkosená část: šířka nahoře a kde mezi `width` (0) a ní (1) výška leží. */
  readonly taper?: { readonly top: FootingWidth; readonly t: number };
}
export const WHOLE = { from: -Infinity, to: Infinity } as const;

/** Pas v jedné výšce: jeden kus, s odskoky víc kusů za sebou. */
export interface StripAt {
  readonly input: StripInput;
  readonly pieces: readonly StripPiece[];
}

const SOLID = 'footing-solid';
const VOID = 'footing-void';

/** O kolik nosná vrstva přečnívá konec referenční čáry stěny (roh se stěnou bez základu). */
function coreReach(m: Model, wall: Wall, end: PathEnd): number {
  if (wall.path.kind !== 'line') return 0;
  // Skutečná stěna (výsledek se pamatuje) má vždy vlastní mřížku oblouků, ne společnou mřížku zkosení.
  const g = withGridCount(null, () => wallGeometry(m, wall));
  if (g.cuts[end].join === 'free') return 0;
  const { start, end: stop } = wall.path;
  const len = pathLength(wall.path) || 1;
  const d = { x: (stop.x - start.x) / len, y: (stop.y - start.y) / len };
  const along = (p: Vec2) => (p.x - start.x) * d.x + (p.y - start.y) * d.y;
  const core = g.layers.filter((l) => l.span.layer.function === 'core').flatMap((l) => l.polygons.flat());
  if (!core.length) return 0;
  const s = core.map(along);
  return end === 'start' ? -Math.min(...s) : Math.max(...s) - len;
}

/** Prodlouží (záporně zkrátí) konec čáry o `by` mm; oblouk jde dál po své kružnici. */
function extended(p: Path, end: PathEnd, by: number): Path {
  if (Math.abs(by) < 1e-6) return p;
  return withEnd(p, end, stationAt(p, end === 'start' ? -by : pathLength(p) + by).point);
}

/** Část čáry mezi vzdálenostmi na čáře středu dlouhé `length` (oblouk s posunem má jinou délku). */
function between(p: Path, length: number, { from, to }: StripPiece): Path {
  const cut = (x: Path, s: number) => splitPath(x, pointAt(p, s / length));
  const head = to < length ? cut(p, to)[0] : p;
  return from > 0 ? cut(head, from)[1] : head;
}

/** Okraje kusu od čáry středu; u zkosené části mezi okraji dole a nahoře (nahoře nikdy širší). */
function edgesOf({ input: { base, values, type } }: StripAt, piece: StripPiece): { lo: number; hi: number } {
  const span = (w: FootingWidth) => partSpan(w, ownWidth(type, values, base.width, w), base, values);
  const low = span(piece.width ?? mainWidth(type, base.width));
  if (!piece.taper) return low;
  const { top, t } = piece.taper;
  const high = topSpan(low, span(top));
  return { lo: low.lo + (high.lo - low.lo) * t, hi: low.hi + (high.hi - low.hi) * t };
}

/** Pracovní stěna kusu základu: čára středu s posunem podle osy, jedna vrstva zadané šířky. */
function virtualWall(s: StripAt, piece: StripPiece, k: number): { wall: Wall; type: WallType } {
  const { base } = s.input;
  const { lo, hi } = edgesOf(s, piece);
  const id = stripKey(s, k);
  // Základ mimo tuto výšku není jádro ani nemá prioritu: napojený pas projde až na jeho vzdálený líc.
  const layer = {
    materialId: piece.width ? SOLID : VOID,
    thickness: hi - lo,
    function: piece.width ? ('core' as const) : ('other' as const),
    extendTop: 0,
    extendBottom: 0,
  };
  const type = { id, name: id, mark: '', bands: [{ height: null, layers: [layer] }] } as unknown as WallType;
  const wall = {
    id,
    category: 'wall',
    typeId: id,
    storeyId: '',
    path: between(offsetPath(base.path, (lo + hi) / 2), pathLength(base.path), piece),
    referenceLine: 'axis',
    side: 'left',
    height: { baseStoreyId: '', baseOffset: 0, top: { kind: 'height', value: 1 } },
  } as unknown as Wall;
  return { wall, type };
}

/** Konec pasu: volný (přesahuje stěnu), nebo spojený s jiným pasem. */
export type StripEnd = 'free' | 'joined';

export interface StripShape {
  readonly id: Id;
  /** Obrysy kusů (proti směru hodin); prázdné = základ v této výšce není. */
  readonly pieces: readonly (readonly (readonly Vec2[])[])[];
  readonly ends: Readonly<Record<PathEnd, StripEnd>>;
  /** Čára středu pasu: volný konec i s přesahem, spojený končí na ose druhého pasu. */
  readonly axis: Path;
}

/**
 * Pracovní model: vyměněné části, zbytek se jen dědí. Kopie by přečetla celý model a přírůstková 3D scéna by
 * desku nad základy přepočítala při každé změně projektu.
 */
const withParts = (m: Model, parts: object): Model =>
  Object.create(m, Object.getOwnPropertyDescriptors(parts)) as Model;

interface Made {
  readonly s: StripAt;
  readonly k: number;
  readonly wall: Wall;
}

/** Volné konce protažené o přesah; zlom mezi kusy zůstane, kde je. */
function longer(m: Model, work: Model, { s, k, wall }: Made): Wall {
  const { wall: host, values, type } = s.input;
  const reach = (end: PathEnd, i: 0 | 1) =>
    k === (end === 'start' ? 0 : s.pieces.length - 1) && endNode(work, wall.id, end).kind === 'free'
      ? (values.ends[i] ?? type.endExtension) + (host ? coreReach(m, host, end) : 0)
      : 0;
  return { ...wall, path: extended(extended(wall.path, 'start', reach('start', 0)), 'end', reach('end', 1)) };
}

function shapeOf(model: Model, s: StripAt, walls: readonly Wall[]): StripShape {
  const [first, last] = [walls[0] as Wall, walls[walls.length - 1] as Wall];
  const state = (w: Wall, end: PathEnd): StripEnd =>
    endNode(model, w.id, end).kind === 'free' ? 'free' : 'joined';
  const axis = jointAxis(model, first);
  return {
    id: s.input.id,
    pieces: walls.map((w, k) => (s.pieces[k]?.width ? wallJunction(model, w).outlines : [])),
    ends: { start: state(first, 'start'), end: state(last, 'end') },
    axis: first === last ? axis : wholeAxis(s.input.base.path, axis.start, jointAxis(model, last).end),
  };
}

/** Čára středu pasu z kusů mezi konci krajních; oblouk drží posun prvního kusu. */
function wholeAxis(base: Path, start: Vec2, end: Vec2): Path {
  const near = nearestOnPath(base, start);
  const t = stationAt(base, near.t * pathLength(base));
  const o = (start.x - t.point.x) * t.normal.x + (start.y - t.point.y) * t.normal.y;
  return withEnd(withEnd(offsetPath(base, o), 'start', start), 'end', end);
}

/** Půdorysy pasů v jedné výšce po napojení. */
export function stripShapes(m: Model, strips: readonly StripAt[]): StripShape[] {
  const made = strips.flatMap((s) => s.pieces.map((p, k) => ({ s, k, ...virtualWall(s, p, k) })));
  const byId = <T extends { id: Id }>(list: readonly T[]) => Object.fromEntries(list.map((x) => [x.id, x]));
  const work = withParts(m, {
    elements: byId(made.map((x) => x.wall)),
    wallTypes: byId(made.map((x) => x.type)),
    materials: { [SOLID]: { id: SOLID, name: SOLID, category: 'Beton a potěry' } },
    openings: {},
    relations: stripRelations(m, strips),
  });
  const walls = made.map((x) => longer(m, work, x));
  const model = withParts(work, { elements: byId(walls) });
  return strips.map((s) =>
    shapeOf(
      model,
      s,
      walls.filter((_, i) => made[i]?.s === s),
    ),
  );
}

/** Čára středu protažená na osu pasu, na který se konec napojuje (délka osy ve výpisu). */
function jointAxis(m: Model, wall: Wall): Path {
  return (['start', 'end'] as const).reduce((path, end) => {
    const node = endNode(m, wall.id, end);
    const other =
      node.kind === 'tee'
        ? node.hostId
        : node.kind === 'group'
          ? node.arms.find((a) => a.wallId !== wall.id)?.wallId
          : undefined;
    const el = other ? m.elements[other] : undefined;
    if (el?.category !== 'wall') return path;
    const at = intersectNearest(carrierOf(path), carrierOf(el.path), endPoint(path, end));
    // Pasy v přímce se neprotnou (nebo až daleko) – osa pak zůstane, kde je.
    return at && dist(at, endPoint(path, end)) < 5000 ? withEnd(path, end, at) : path;
  }, wall.path);
}
