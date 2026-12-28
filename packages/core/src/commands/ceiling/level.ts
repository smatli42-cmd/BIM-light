// Příkazy úrovní podhledu (návrh podhledů P3): přidat, smazat a změnit pořadí překrytí. Čela mezi výškami se
// nezadávají, jádro je dopočítá (ceiling/edges.ts).
import { checkHeight } from '../../ceiling/check-height.ts';
import { boxPoints } from '../../ceiling/level-box.ts';
import { LEVEL_KIND_NAMES, levelDefaultHeight } from '../../ceiling/level-new.ts';
import {
  BAND_WIDTH,
  BASE_LEVEL,
  CEILING_LEVEL_KINDS,
  type CeilingLevel,
  type CeilingLevelKind,
} from '../../ceiling/types.ts';
import { keptEdges } from '../../ceiling/edge-carry.ts';
import type { Vec2 } from '../../geometry/index.ts';
import { S } from '../schema.ts';
import { OUTLINE_SCHEMA } from '../slab/shared.ts';
import { defineCommand, fail } from '../types.ts';
import {
  bandShape,
  LEVEL_REF,
  levelOf,
  levelsOf,
  levelTyped,
  ownShape,
  solvedOf,
  withLevels,
} from './level-shared.ts';
import { RING_SCHEMA, type RingInput } from './ring.ts';
import {
  ceilingOf,
  ensureCeilingType,
  GROUP,
  HEIGHT_SCHEMA,
  heightOf,
  lowerNotes,
  putCeilings,
  TYPE_SCHEMA,
  type HeightInput,
} from './shared.ts';

interface AddParams extends HeightInput, RingInput {
  ceilingId: string;
  kind: CeilingLevelKind;
  name?: string;
  width?: number;
  depth?: number;
  center?: Vec2;
  typeId?: string;
}

function newShape(p: AddParams): CeilingLevel['shape'] {
  if (p.kind === 'band') {
    if (p.points || p.center || p.depth !== undefined || p.radius !== undefined)
      fail('invalid-params', 'Pás po obvodu má jen width, obrysu se přizpůsobí sám');
    return bandShape(p.width ?? BAND_WIDTH.standard);
  }
  if (p.points) return ownShape({ ...p, points: p.points });
  const { center: c, width: w, depth: d } = p;
  if (!c || w === undefined || d === undefined)
    return fail('invalid-params', 'Zadej points, nebo center, width a depth');
  const points = boxPoints({ x0: c.x - w / 2, y0: c.y - d / 2, x1: c.x + w / 2, y1: c.y + d / 2 });
  return ownShape({ points, ...(p.radius && { radius: p.radius }) });
}

export const ceilingAddLevel = defineCommand<AddParams>({
  name: 'ceiling.addLevel',
  label: 'Přidat úroveň podhledu',
  description:
    'Přidá do podhledu úroveň v jiné výšce. kind: band = pás po obvodu (jen width, nejvýš jeden), drop = sníženina, ' +
    'island = ostrůvek, raise = zvýšený střed. Tvar je points (vlastní obrys v mm), nebo center s width a depth ' +
    '(obdélník), radius = zaoblené rohy; co přesahuje podhled, se ořízne. Výška clearHeight, nebo drop; chybí = pás o 150 a sníženina ' +
    's ostrůvkem o 200 mm níž než základní úroveň, zvýšený střed o 100 mm výš. Později přidaná úroveň překrývá ' +
    'dřívější (ceiling.orderLevel), pás se vloží pod ostatní. Svislá čela vzniknou sama.',
  group: GROUP,
  examples: [
    { ceilingId: 'CEILING_ID', kind: 'band', width: 500, clearHeight: 2500 },
    { ceilingId: 'CEILING_ID', kind: 'island', center: { x: 1900, y: 2300 }, width: 1800, depth: 900 },
    {
      ceilingId: 'CEILING_ID',
      kind: 'island',
      center: { x: 4200, y: 2300 },
      width: 1500,
      depth: 1500,
      radius: 300,
    },
  ],
  params: S.object(
    {
      ceilingId: S.id,
      kind: S.enumOf(CEILING_LEVEL_KINDS, 'druh úrovně'),
      name: { type: 'string', description: 'název úrovně, např. Nad linkou; chybí = podle druhu' },
      width: S.number('šířka pásu (100 až 2000), nebo šířka obdélníku ve směru x (mm)'),
      depth: S.number('hloubka obdélníku ve směru y (mm)'),
      center: S.point,
      points: OUTLINE_SCHEMA,
      ...RING_SCHEMA,
      ...HEIGHT_SCHEMA,
      typeId: { ...TYPE_SCHEMA, description: `${TYPE_SCHEMA.description}; chybí = skladba podhledu` },
    },
    ['ceilingId', 'kind'],
  ),
  run(model, p, ctx) {
    const s = solvedOf(model, p.ceilingId);
    const c = s.ceiling;
    const old = levelsOf(c);
    if (p.kind === 'band' && old.some((l) => l.shape.kind === 'band'))
      fail('invalid', 'Pás po obvodu už tu je. Změňte jeho šířku nebo výšku.');
    const t = p.typeId === undefined ? null : ensureCeilingType(model, p.typeId, ctx.newId);
    const plain: CeilingLevel = {
      id: ctx.newId(),
      kind: p.kind,
      name: p.name?.trim() || LEVEL_KIND_NAMES[p.kind],
      shape: newShape(p),
      height: heightOf(p) ?? levelDefaultHeight(s, p.kind),
    };
    const level = t ? levelTyped(c, plain, t.type.id) : plain;
    const next = withLevels(c, p.kind === 'band' ? [level, ...old] : [...old, level]);
    const m = putCeilings(t?.model ?? model, [next]);
    checkHeight(m, next, level.height);
    return { model: m, created: [level.id], ...(heightOf(p) && { notes: lowerNotes(m, [c.id]) }) };
  },
});

export const ceilingDeleteLevel = defineCommand<{ ceilingId: string; levelId: string }>({
  name: 'ceiling.deleteLevel',
  label: 'Smazat úroveň podhledu',
  description:
    'Smaže úroveň podhledu; její čela zmizí s ní a místo vyplní úroveň pod ní. Základní úroveň smazat nejde, ' +
    'celý podhled maže ceiling.delete.',
  group: GROUP,
  params: S.object(LEVEL_REF, ['ceilingId', 'levelId']),
  run(model, p) {
    const c = ceilingOf(model, p.ceilingId);
    const { id } = levelOf(c, p.levelId);
    return {
      model: putCeilings(model, [
        keptEdges(
          withLevels(
            c,
            levelsOf(c).filter((l) => l.id !== id),
          ),
        ),
      ]),
    };
  },
});

export const ceilingOrderLevel = defineCommand<{ ceilingId: string; levelId: string; above: string }>({
  name: 'ceiling.orderLevel',
  label: 'Pořadí úrovní podhledu',
  description:
    'Přesune úroveň v pořadí překrytí hned nad úroveň above (base = úplně dolů, hned nad základní). Kde se úrovně ' +
    'překrývají, platí ta, která je v pořadí výš; na výšce podhledu pořadí nezáleží.',
  group: GROUP,
  examples: [{ ceilingId: 'CEILING_ID', levelId: 'LEVEL_ID', above: BASE_LEVEL }],
  params: S.object(
    { ...LEVEL_REF, above: { type: 'string', description: 'úroveň, nad kterou se dá; base = základní' } },
    ['ceilingId', 'levelId', 'above'],
  ),
  run(model, p) {
    const c = ceilingOf(model, p.ceilingId);
    const level = levelOf(c, p.levelId);
    if (p.above === level.id) fail('invalid-params', 'Úroveň nejde dát nad sebe samu');
    const rest = levelsOf(c).filter((l) => l.id !== level.id);
    const at = p.above === BASE_LEVEL ? 0 : rest.indexOf(levelOf(c, p.above)) + 1;
    return { model: putCeilings(model, [withLevels(c, [...rest.slice(0, at), level, ...rest.slice(at)])]) };
  },
});
