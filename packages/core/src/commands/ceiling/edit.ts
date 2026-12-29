// Příkazy podhledu: výška a skladba, obrys a vazba na místnost, smazání.
import { checkHeight } from '../../ceiling/check-height.ts';
import { ownOutline } from '../../ceiling/follow.ts';
import { solvedCeiling } from '../../ceiling/solve.ts';
import { carryEdges } from '../../ceiling/edge-carry.ts';
import type { Ceiling, CeilingLevel, CeilingOutline } from '../../ceiling/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import { omitIds } from '../../model/update.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { OUTLINE_SCHEMA, validOutline } from '../slab/shared.ts';
import { defineCommand, fail } from '../types.ts';
import { roomForCeiling } from './create.ts';
import { levelsOf, withLevels } from './level-shared.ts';
import { reshapedRing, RING_SCHEMA, withRadius } from './ring.ts';
import {
  ceilingOf,
  ensureCeilingType,
  GROUP,
  HEIGHT_SCHEMA,
  heightOf,
  IDS_SCHEMA,
  lowerNotes,
  putCeilings,
  TYPE_SCHEMA,
  type HeightInput,
} from './shared.ts';

/** Zadaná výška znamená vodorovnou část, šikminy pak nejdou až do hřebene. */
function withoutRidge(c: Ceiling): Ceiling {
  if (!c.attic?.ridge) return c;
  const { ridge: _all, ...attic } = c.attic;
  return { ...c, attic };
}

/** Úroveň bez vlastní skladby: jde s podhledem. */
const sameType = ({ typeId: _own, ...l }: CeilingLevel): CeilingLevel => l;

export const ceilingUpdate = defineCommand<HeightInput & { ceilingIds: string[]; typeId?: string }>({
  name: 'ceiling.update',
  label: 'Upravit podhled',
  description:
    'Změní výšku (clearHeight = světlá výška od podlahy, nebo drop = pod stropem) nebo skladbu (typeId) podhledů. ' +
    'Co není zadané, zůstane. Výška je jen základní úroveň, skladba platí pro všechny úrovně a jejich výjimky smaže; ' +
    'jen jednu úroveň mění ceiling.updateLevel.',
  group: GROUP,
  examples: [{ ceilingIds: ['CEILING_ID'], clearHeight: 2500 }],
  params: S.object({ ceilingIds: IDS_SCHEMA, ...HEIGHT_SCHEMA, typeId: TYPE_SCHEMA }, ['ceilingIds']),
  run(model, p, ctx) {
    const height = heightOf(p);
    const t = p.typeId === undefined ? null : ensureCeilingType(model, p.typeId, ctx.newId);
    const list = p.ceilingIds.map((id): Ceiling => {
      const c = ceilingOf(model, id);
      const typed = t ? { ...withLevels(c, levelsOf(c).map(sameType)), typeId: t.type.id } : c;
      return height ? { ...withoutRidge(typed), height } : typed;
    });
    const m = putCeilings(t?.model ?? model, list);
    if (!height) return { model: m };
    list.forEach((c) => checkHeight(m, c));
    return { model: m, notes: lowerNotes(m, p.ceilingIds) };
  },
});

/** Obrys podle místnosti, ve které podhled je; bez vazby poslední obrys místnosti jako vlastní. */
function boundOutline(m: Model, c: Ceiling, bound: boolean): CeilingOutline {
  if (bound === (c.outline.kind === 'room')) return c.outline;
  if (c.outline.kind === 'room')
    return ownOutline(m, c.outline.roomId) ?? fail('invalid', 'Místnost není uzavřená, obrys nejde převzít');
  const room =
    solvedCeiling(m, c.id)?.room ?? fail('invalid', 'Podhled není v žádné místnosti, nemá se čeho držet');
  return { kind: 'room', roomId: roomForCeiling(m, room.id, c.id).id };
}

export const ceilingSetOutline = defineCommand<{
  ceilingId: string;
  bound?: boolean;
  points?: Vec2[];
  bulges?: number[];
  radius?: number;
  holes?: Vec2[][];
}>({
  name: 'ceiling.setOutline',
  label: 'Obrys podhledu',
  description:
    'Obrys podhledu: bound true = drží se obrysu místnosti, ve které je (po změně stěn se přepočítá), false = ' +
    'vlastní obrys, který se stěnami nehýbe; nebo points (a bulges = oblouky, holes) = nový vlastní obrys v mm; radius = poloměr rohů vlastního obrysu, i sám.',
  group: GROUP,
  examples: [{ ceilingId: 'CEILING_ID', bound: false }],
  params: S.object(
    {
      ceilingId: S.id,
      bound: { type: 'boolean', description: 'držet se obrysu místnosti' },
      points: OUTLINE_SCHEMA,
      ...RING_SCHEMA,
      holes: { type: 'array', items: OUTLINE_SCHEMA, description: 'otvory v podhledu; chybí = beze změny' },
    },
    ['ceilingId'],
  ),
  run(model, p) {
    const c = ceilingOf(model, p.ceilingId);
    if (p.radius !== undefined && !p.points && p.bound === undefined) {
      const o = c.outline;
      if (o.kind !== 'own') return fail('invalid', 'Poloměr rohů má jen vlastní obrys, tento drží místnost');
      const { holes } = o;
      const next = { kind: 'own' as const, ...withRadius(o, p.radius), ...(holes && { holes }) };
      return { model: putCeilings(model, [carryEdges(c, { ...c, outline: next })]) };
    }
    if ((p.points ? 1 : 0) + (p.bound === undefined ? 0 : 1) !== 1)
      fail('invalid-params', 'Zadej bound, nebo points');
    const kept = c.outline.kind === 'own' ? c.outline.holes : undefined;
    const holes = p.holes?.map((h) => validOutline(h)) ?? kept;
    const outline: CeilingOutline = p.points
      ? {
          kind: 'own',
          ...reshapedRing(p.points, p, c.outline.kind === 'own' ? c.outline.radius : undefined),
          ...(holes?.length && { holes }),
        }
      : boundOutline(model, c, !!p.bound);
    return { model: putCeilings(model, [carryEdges(c, { ...c, outline })]) };
  },
});

export const ceilingDelete = defineCommand<{ ceilingIds: string[] }>({
  name: 'ceiling.delete',
  label: 'Smazat podhled',
  description: 'Smaže podhledy; světlá výška místnosti se vrátí ke konstrukci. Typy podhledů zůstanou.',
  group: GROUP,
  params: S.object({ ceilingIds: IDS_SCHEMA }, ['ceilingIds']),
  run(model, p) {
    p.ceilingIds.forEach((id) => ceilingOf(model, id));
    return { model: { ...model, ceilings: omitIds(model.ceilings, p.ceilingIds) } };
  },
});
