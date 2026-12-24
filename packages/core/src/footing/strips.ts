// Půdorys pasů v jedné výšce (návrh základů 3.4): roh, T a kříž převezme pas z napojení stěn. Napojení se
// neprogramuje znovu – z částí základů vznikne pracovní model stěn s jednou vrstvou a stejnými vztahy a rohy
// spočítá junction/ (jeden mechanismus pro stěny i pasy). Základ, který v dané výšce není, dostane materiál
// bez priority, takže hlubší pas projde pod mělčím až na jeho vnější líc.
import {
  carrierOf,
  dist,
  endPoint,
  intersectNearest,
  offsetPath,
  pathLength,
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
import type { WallConnection } from '../relation/types.ts';
import { allConnections } from '../wall/queries.ts';
import { wallGeometry } from '../wall/geometry.ts';
import type { Wall, WallType } from '../wall/types.ts';
import { freeJoins } from './free-joins.ts';
import { mainWidth, ownWidth, partSpan, type FootingBase, type FootingValues } from './resolve.ts';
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

/** Šířka části ve výšce; `width` null = základ v této výšce není (napojení ho jen obejde). */
export interface StripAt {
  readonly input: StripInput;
  readonly width: FootingWidth | null;
}

const SOLID = 'footing-solid';
const VOID = 'footing-void';
const key = (id: Id) => `footing:${id}`;

/** O kolik nosná vrstva přečnívá konec referenční čáry stěny (roh se stěnou bez základu). */
function coreReach(m: Model, wall: Wall, end: PathEnd): number {
  if (wall.path.kind !== 'line') return 0;
  const g = wallGeometry(m, wall);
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

/** Pracovní stěna základu: čára středu s posunem podle osy, jedna vrstva zadané šířky. */
function virtualWall(s: StripAt): { wall: Wall; type: WallType } {
  const { base, values, type: footing, id: own } = s.input;
  const use = s.width ?? mainWidth(footing, base.width);
  const width = ownWidth(footing, values, base.width, use);
  const { lo, hi } = partSpan(use, width, base, values);
  const id = key(own);
  // Základ mimo tuto výšku není jádro ani nemá prioritu: napojený pas projde až na jeho vzdálený líc.
  const layer = {
    materialId: s.width ? SOLID : VOID,
    thickness: width,
    function: s.width ? ('core' as const) : ('other' as const),
    extendTop: 0,
    extendBottom: 0,
  };
  const type = { id, name: id, mark: '', bands: [{ height: null, layers: [layer] }] } as unknown as WallType;
  const wall = {
    id,
    category: 'wall',
    typeId: id,
    storeyId: '',
    path: offsetPath(base.path, (lo + hi) / 2),
    referenceLine: 'axis',
    side: 'left',
    height: { baseStoreyId: '', baseOffset: 0, top: { kind: 'height', value: 1 } },
  } as unknown as Wall;
  return { wall, type };
}

/** Napojení stěn přenesená na jejich základy (styl rohu stěny se nepřenáší, pas se vždy spojí) a volné pasy. */
function virtualRelations(m: Model, strips: readonly StripAt[]): Record<Id, WallConnection> {
  const own = new Map(strips.flatMap((s) => (s.input.wall ? [[s.input.wall.id, key(s.input.id)]] : [])));
  const out: Record<Id, WallConnection> = {};
  for (const c of allConnections(m)) {
    const a = own.get(c.relating.wallId);
    const b = own.get(c.related.wallId);
    if (!a || !b || c.noJoin) continue;
    out[c.id] = {
      id: c.id,
      kind: 'wall-connection',
      relating: { wallId: a, at: c.relating.at },
      related: { wallId: b, at: c.related.at },
    };
  }
  for (const j of freeJoins(strips.map((s) => s.input)))
    out[j.id] = {
      id: j.id,
      kind: 'wall-connection',
      relating: { wallId: key(j.relating.id), at: j.relating.at },
      related: { wallId: key(j.related.id), at: j.related.at },
    };
  return out;
}

/** Konec pasu: volný (přesahuje stěnu), nebo spojený s jiným pasem. */
export type StripEnd = 'free' | 'joined';

export interface StripShape {
  readonly id: Id;
  /** Obrysy (proti směru hodin); prázdné = základ v této výšce není. */
  readonly rings: readonly (readonly Vec2[])[];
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

/** Půdorysy pasů v jedné výšce po napojení. */
export function stripShapes(m: Model, strips: readonly StripAt[]): StripShape[] {
  const made = strips.map((s) => ({ s, ...virtualWall(s) }));
  const byId = <T extends { id: Id }>(list: readonly T[]) => Object.fromEntries(list.map((x) => [x.id, x]));
  const work = withParts(m, {
    elements: byId(made.map((x) => x.wall)),
    wallTypes: byId(made.map((x) => x.type)),
    materials: { [SOLID]: { id: SOLID, name: SOLID, category: 'Beton a potěry' } },
    openings: {},
    relations: virtualRelations(m, strips),
  });
  const free = (id: Id, end: PathEnd) => endNode(work, id, end).kind === 'free';
  const longer = made.map(({ s, wall }) => {
    const { wall: host, values, type } = s.input;
    const reach = (end: PathEnd, i: 0 | 1) =>
      free(wall.id, end) ? (values.ends[i] ?? type.endExtension) + (host ? coreReach(m, host, end) : 0) : 0;
    return {
      ...wall,
      path: extended(extended(wall.path, 'start', reach('start', 0)), 'end', reach('end', 1)),
    };
  });
  const model = withParts(work, { elements: byId(longer) });
  return longer.map((wall, i) => {
    const s = strips[i] as StripAt;
    const state = (end: PathEnd): StripEnd => (free(wall.id, end) ? 'free' : 'joined');
    return {
      id: s.input.id,
      rings: s.width ? wallJunction(model, wall).outlines : [],
      ends: { start: state('start'), end: state('end') },
      axis: jointAxis(model, wall),
    };
  });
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
