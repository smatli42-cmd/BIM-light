// Příkazy úrovní podhledu (návrh podhledů P3): výška, rozměry, odstupy od stěn a posun – totéž, co dělá tah myší a pole
// na stránce úrovně.
import { checkHeight } from '../../ceiling/check-height.ts';
import {
  boxOf,
  boxPoints,
  LEVEL_SIDES,
  wallsAround,
  type LevelBox,
  type LevelSide,
} from '../../ceiling/level-box.ts';
import { center, moved, nearestTable, tablesUnder } from '../../ceiling/level-snap.ts';
import type { CeilingSolved } from '../../ceiling/solve.ts';
import {
  BASE_LEVEL,
  CEILING_GRID_STARTS,
  MIN_LEVEL_SIZE,
  type Ceiling,
  type CeilingGridStart,
  type CeilingLevel,
  type CeilingRing,
} from '../../ceiling/types.ts';
import { hasArcs } from '../../ceiling/ring.ts';
import { sub } from '../../geometry/index.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { OUTLINE_SCHEMA } from '../slab/shared.ts';
import { defineCommand, fail } from '../types.ts';
import {
  bandShape,
  baseTyped,
  boxOfLevel,
  fittedShape,
  inRange,
  LEVEL_REF,
  levelOf,
  levelTyped,
  needGrid,
  solvedOf,
  startedAt,
  withLevel,
} from './level-shared.ts';
import { needRoom, ownBase, withBaseShape } from './base-level.ts';
import { keptIsland } from './island-edge.ts';
import { reshapedRing, RING_SCHEMA, withRadius, type RingInput } from './ring.ts';
import {
  ensureCeilingType,
  GROUP,
  HEIGHT_SCHEMA,
  heightOf,
  lowerNotes,
  putCeilings,
  TYPE_SCHEMA,
  type HeightInput,
  withoutRidge,
} from './shared.ts';

interface Ref {
  ceilingId: string;
  levelId: string;
}
type Gaps = Partial<Record<LevelSide, number>>;
interface UpdateParams extends Ref, HeightInput, Gaps, RingInput {
  name?: string;
  width?: number;
  depth?: number;
  typeId?: string;
  gridStart?: CeilingGridStart;
}

/** Nová šířka a hloubka: levý horní roh stojí, a když se úroveň nevejde, posune se zpátky do podhledu. */
function resized(s: CeilingSolved, b: LevelBox, p: Pick<UpdateParams, 'width' | 'depth'>): LevelBox {
  const all = boxOf(s.plan.flatMap((q) => q.outer));
  const width = p.width === undefined ? b.x1 - b.x0 : inRange(p.width, MIN_LEVEL_SIZE, all.x1 - all.x0);
  const depth = p.depth === undefined ? b.y1 - b.y0 : inRange(p.depth, MIN_LEVEL_SIZE, all.y1 - all.y0);
  const x0 = p.width === undefined ? b.x0 : Math.max(all.x0, Math.min(b.x0, all.x1 - width));
  const y1 = p.depth === undefined ? b.y1 : Math.min(all.y1, Math.max(b.y1, all.y0 + depth));
  return { x0, y0: y1 - depth, x1: x0 + width, y1 };
}

/** Odstup strany od stěny: úroveň se posune, rozměr zůstane. */
function spaced(s: CeilingSolved, b: LevelBox, side: LevelSide, gap: number): LevelBox {
  const w = wallsAround(s.plan, b);
  const across = side === 'left' || side === 'right';
  const room = across ? w.x1 - w.x0 - (b.x1 - b.x0) : w.y1 - w.y0 - (b.y1 - b.y0);
  const v = inRange(gap, 0, Math.max(0, room));
  if (across) return moved(b, { x: side === 'left' ? w.x0 + v - b.x0 : w.x1 - v - b.x1, y: 0 });
  return moved(b, { x: 0, y: side === 'bottom' ? w.y0 + v - b.y0 : w.y1 - v - b.y1 });
}

function shaped(s: CeilingSolved, l: CeilingLevel, p: UpdateParams): CeilingLevel {
  const sides = LEVEL_SIDES.filter((k) => p[k] !== undefined);
  if (l.shape.kind === 'band') {
    if (p.points || p.depth !== undefined || p.radius !== undefined || sides.length) boxOfLevel(l);
    return p.width === undefined ? l : { ...l, shape: bandShape(p.width) };
  }
  if (p.points) {
    if (p.width !== undefined || p.depth !== undefined || sides.length)
      fail('invalid-params', 'Zadej points, nebo rozměry a odstupy, ne obojí');
    return { ...l, shape: { kind: 'own', ...reshapedRing(p.points, p, l.shape.radius) } };
  }
  if (p.bulges) fail('invalid-params', 'Oblouky bulges patří k bodům points');
  const sized = p.width !== undefined || p.depth !== undefined || sides.length > 0;
  const next = sized ? placedShape(s, l, p, sides) : l.shape;
  if (p.radius === undefined) return next === l.shape ? l : { ...l, shape: next };
  return { ...l, shape: { kind: 'own', ...withRadius(next as CeilingRing, p.radius) } };
}

/** Rozměr a odstupy od stěn; tvar s oblouky se jedním rozměrem zvětší celý. */
function placedShape(s: CeilingSolved, l: CeilingLevel, p: UpdateParams, sides: readonly LevelSide[]) {
  if ((p.left !== undefined && p.right !== undefined) || (p.top !== undefined && p.bottom !== undefined))
    fail('invalid-params', 'Zadej jen jeden z protilehlých odstupů, druhý dopočte rozměr');
  const { ring, box } = boxOfLevel(l);
  const ratio = (box.x1 - box.x0) / (box.y1 - box.y0);
  const size = {
    ...(p.width !== undefined && { width: p.width }),
    ...(p.depth !== undefined && { depth: p.depth }),
  };
  if (hasArcs(ring) && size.width !== undefined && size.depth === undefined) size.depth = size.width / ratio;
  else if (hasArcs(ring) && size.depth !== undefined && size.width === undefined)
    size.width = size.depth * ratio;
  const to = sides.reduce((b, k) => spaced(s, b, k, p[k] as number), resized(s, box, size));
  return fittedShape(ring, box, to);
}

const GAP = (where: string) => S.number(`odstup od stěny ${where} (mm); úroveň se posune, rozměr zůstane`);

export const ceilingUpdateLevel = defineCommand<UpdateParams>({
  name: 'ceiling.updateLevel',
  label: 'Upravit úroveň podhledu',
  description:
    'Změní úroveň podhledu: výšku (clearHeight, nebo drop), width (u pásu jeho šířka) a depth, odstup od stěny left, ' +
    'right, top (nahoře v půdorysu) nebo bottom, celý tvar points, poloměr rohů radius, name a skladbu typeId (stejná jako podhled = bez ' +
    'výjimky). gridStart = počátek rastru kazet nebo lamel: center (kraje nejméně půl kazety), nebo corner (vlevo nahoře celá). levelId base = základní úroveň: výška a skladba, s vlastním obrysem podhledu i jeho rozměry a odstupy. Co není zadané, zůstane.',
  group: GROUP,
  examples: [{ ceilingId: 'CEILING_ID', levelId: 'LEVEL_ID', width: 3600, depth: 1500, left: 0, top: 0 }],
  params: S.object(
    {
      ...LEVEL_REF,
      name: { type: 'string', description: 'název úrovně' },
      ...HEIGHT_SCHEMA,
      width: S.number('šířka pásu (100 až 2000), nebo šířka úrovně ve směru x (mm, aspoň 200)'),
      depth: S.number('hloubka úrovně ve směru y (mm, aspoň 200)'),
      left: GAP('vlevo'),
      right: GAP('vpravo'),
      top: GAP('nahoře'),
      bottom: GAP('dole'),
      points: OUTLINE_SCHEMA,
      ...RING_SCHEMA,
      typeId: TYPE_SCHEMA,
      gridStart: S.enumOf(CEILING_GRID_STARTS, 'počátek rastru'),
    },
    ['ceilingId', 'levelId'],
  ),
  run(model, p, ctx) {
    const s = solvedOf(model, p.ceilingId);
    const height = heightOf(p);
    const t = p.typeId === undefined ? null : ensureCeilingType(model, p.typeId, ctx.newId);
    const shapedTo = p.levelId === BASE_LEVEL ? base(s.ceiling, p) : withLevel(s.ceiling, edited(s, p));
    const next = p.gridStart ? startedAt(shapedTo, p.levelId, p.gridStart) : shapedTo;
    const m = putCeilings(t?.model ?? model, [next]);
    if (p.gridStart) needGrid(m, p.ceilingId, p.levelId);
    if (height) checkHeight(m, next, height);
    const out = keptIsland(model, m, p.ceilingId, p.levelId, ctx);
    return { model: out, ...(height && { notes: lowerNotes(out, [p.ceilingId]) }) };

    function base(c: Ceiling, q: UpdateParams): Ceiling {
      if (q.name !== undefined) fail('invalid', 'Základní úroveň vlastní název nemá');
      const sides = LEVEL_SIDES.some((k) => q[k] !== undefined);
      const form = [q.width, q.depth, q.points, q.radius].some((v) => v !== undefined) || sides;
      if (sides) needRoom(s);
      const own = form ? ownBase(model, s) : null;
      const sized = own ? withBaseShape(c, shaped(own.solved, own.level, q).shape) : c;
      const typed = t ? baseTyped(sized, t.type.id) : sized;
      return height ? { ...withoutRidge(typed), height } : typed;
    }
    function edited(x: CeilingSolved, q: UpdateParams): CeilingLevel {
      const l = shaped(x, levelOf(x.ceiling, q.levelId), q);
      const named = { ...l, name: q.name?.trim() || l.name, ...(height && { height }) };
      return t ? levelTyped(x.ceiling, named, t.type.id) : named;
    }
  },
});

const MOVE_TO = ['roomAxis', 'table'] as const;
type MoveTo = (typeof MOVE_TO)[number];

/** Úroveň na osu místnosti (rozměr zůstane), nebo přesně nad nejbližší stůl. */
function placed(m: Model, s: CeilingSolved, b: LevelBox, to: MoveTo): LevelBox {
  if (to === 'roomAxis') return moved(b, sub(center(boxOf(s.plan.flatMap((p) => p.outer))), center(b)));
  return nearestTable(tablesUnder(m, s), b)?.box ?? fail('invalid', 'Pod podhledem žádný stůl nestojí');
}

export const ceilingMoveLevel = defineCommand<Ref & { vector?: { x: number; y: number }; to?: MoveTo }>({
  name: 'ceiling.moveLevel',
  label: 'Posunout úroveň podhledu',
  description:
    'Posune úroveň podhledu o vector {x, y} v mm, nebo na místo to: roomAxis = střed na osu místnosti, table = ' +
    'přesně nad nejbližší stůl (převezme i jeho rozměr). Čela jdou s úrovní. Odstup od stěny číslem nastaví ' +
    'ceiling.updateLevel.',
  group: GROUP,
  examples: [
    { ceilingId: 'CEILING_ID', levelId: 'LEVEL_ID', vector: { x: 500, y: 0 } },
    { ceilingId: 'CEILING_ID', levelId: 'LEVEL_ID', to: 'roomAxis' },
  ],
  params: S.object({ ...LEVEL_REF, vector: S.point, to: S.enumOf(MOVE_TO, 'cíl posunu místo vektoru') }, [
    'ceilingId',
    'levelId',
  ]),
  run(model, p, ctx) {
    if (!p.vector === !p.to) fail('invalid-params', 'Zadej vector, nebo to');
    const s = solvedOf(model, p.ceilingId);
    const own = p.levelId === BASE_LEVEL ? ownBase(model, s) : null;
    if (own && p.to) needRoom(s);
    const l = own?.level ?? levelOf(s.ceiling, p.levelId);
    const { ring, box } = boxOfLevel(l);
    const to = p.to ? placed(model, own?.solved ?? s, box, p.to) : moved(box, p.vector ?? { x: 0, y: 0 });
    // Nad stůl se úroveň usadí jako obdélník stolu, zaoblení rohů si nechá.
    const shape =
      p.to === 'table'
        ? fittedShape({ ...ring, points: boxPoints(box), bulges: [] }, box, to)
        : fittedShape(ring, box, to);
    const next = own ? withBaseShape(s.ceiling, shape) : withLevel(s.ceiling, { ...l, shape });
    return { model: keptIsland(model, putCeilings(model, [next]), p.ceilingId, p.levelId, ctx) };
  },
});
