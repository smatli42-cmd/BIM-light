// Příkazy ploché střechy (plocha-strecha P1): spád desky a vpusti. Spád se zadává v %, výšky se dopočítají
// (Rozhodl Code 3); vpusť je bod v desce (Rozhodl Code 6), jde s deskou a zaniká s ní.
import type { Vec2 } from '../../geometry/index.ts';
import { pointInPolygon } from '../../selection/pick.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putDrains, putElements, removeDrains } from '../../model/update.ts';
import {
  DEFAULT_DRAIN_DIAMETER,
  DEFAULT_DRAINAGE_SLOPE,
  DRAINAGE_MODES,
  MAX_DRAINAGE_SLOPE,
  MIN_DRAINAGE_SLOPE,
  type Drain,
  type DrainageMode,
  type SlabDrainage,
} from '../../flat-roof/types.ts';
import type { Slab } from '../../slab/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { slabOf } from '../slab/shared.ts';
import { roofSlabOf } from './shared.ts';
import { defineCommand, fail } from '../types.ts';
import { DRAIN_TYPE_COMMANDS, drainTypeOf } from './drain-types.ts';
import { slabAddDrainageLine, slabRemoveDrainageLine } from './lines.ts';
import { projectSetDrainageRules } from './rules.ts';
import { scupperPlace } from './scupper.ts';
import { slabSetEdgeStrip } from './edge-strip.ts';
import { slabTypeLoad } from './library.ts';

const IDS = { type: 'array', items: S.id, minItems: 1 } as JsonSchema;

export const drainOf = (m: Model, id: Id): Drain =>
  m.drains[id] ?? fail('not-found', `Vpusť ${id} neexistuje`);

export function inside(s: Slab, p: Vec2): Vec2 {
  const inHole = (s.holes ?? []).some((h) => pointInPolygon(p, h));
  if (!pointInPolygon(p, s.outline) || inHole) fail('invalid', 'Vpusť musí ležet uvnitř desky');
  return p;
}

export interface SetDrainageParams {
  slabIds: Id[];
  mode?: DrainageMode;
  slope?: number;
  minThickness?: number;
  direction?: number;
  angle?: number;
}

export const slabSetDrainage = defineCommand<SetDrainageParams>({
  name: 'slab.setDrainage',
  label: 'Spád střechy',
  description:
    'Spád desky ploché střechy (funkce Střecha; mění se jen zadané): mode drains = k vpustem (obrácené ' +
    'jehlany, hřbety a úžlabí), plane = rovina (pultový spád ve směru direction, stupně, 0 = +x), none = bez ' +
    'spádu; slope v % (výchozí 2); minThickness = nejmenší tloušťka spádové vrstvy u vpusti (mm, chybí = podle ' +
    'typu); angle = natočení rastru jehlanů (stupně, chybí = podle nejdelší hrany). Spádová vrstva je vrstva ' +
    'skladby s variable (slabType.updateLayer). topOffset desky = horní líc v nejnižším místě.',
  group: 'Plochá střecha',
  params: S.object(
    {
      slabIds: IDS,
      mode: S.enumOf(DRAINAGE_MODES, 'drains = k vpustem, plane = rovina, none = bez spádu'),
      slope: S.number('spád v %', { minimum: MIN_DRAINAGE_SLOPE, maximum: MAX_DRAINAGE_SLOPE }),
      minThickness: S.number('nejmenší tloušťka spádové vrstvy (mm)', { minimum: 0 }),
      direction: S.number('směr stékání roviny (stupně)'),
      angle: S.number('natočení rastru jehlanů (stupně)'),
    },
    ['slabIds'],
  ),
  run(model, { slabIds, ...p }) {
    const out = slabIds.map((id) => {
      const s = roofSlabOf(model, id);
      const prev: SlabDrainage = s.drainage ?? { mode: 'drains', slope: DEFAULT_DRAINAGE_SLOPE };
      const next: SlabDrainage = { ...prev, ...p };
      return { ...s, drainage: next };
    });
    return { model: putElements(model, out) };
  },
});

export const drainPlace = defineCommand<{ slabId: Id; points: Vec2[]; diameter?: number; typeId?: Id }>({
  name: 'drain.place',
  label: 'Vpusť',
  description:
    'Osadí vpusti (body v mm) do desky ploché střechy (funkce Střecha). Bez zadaného spádu dostane deska ' +
    'spád k vpustem 2 %. diameter = DN (výchozí 100), typeId = typ vpusti (DN pak z typu). Bod mimo desku = chyba.',
  group: 'Plochá střecha',
  params: S.object(
    {
      slabId: S.id,
      points: { type: 'array', items: S.point, minItems: 1 },
      diameter: S.number('jmenovitá světlost DN (mm)', { exclusiveMinimum: 0 }),
      typeId: S.id,
    },
    ['slabId', 'points'],
  ),
  run(model, p, ctx) {
    const s = roofSlabOf(model, p.slabId);
    const type = p.typeId ? drainTypeOf(model, p.typeId) : null;
    const drains: Drain[] = p.points.map((pt) => ({
      id: ctx.newId(),
      ifcClass: 'IfcWasteTerminal',
      category: 'slab',
      discipline: s.discipline,
      status: s.status,
      variant: ctx.variant,
      storeyId: s.storeyId,
      hostId: s.id,
      point: inside(s, pt),
      diameter: type?.diameter ?? p.diameter ?? DEFAULT_DRAIN_DIAMETER,
      ...(type && { typeId: type.id }),
    }));
    const slab = s.drainage
      ? s
      : { ...s, drainage: { mode: 'drains', slope: DEFAULT_DRAINAGE_SLOPE } as const };
    return { model: putDrains(putElements(model, [slab]), drains), created: drains.map((d) => d.id) };
  },
});

export const drainMove = defineCommand<{ drainIds: Id[]; vector: Vec2 }>({
  name: 'drain.move',
  label: 'Posunout vpusť',
  description: 'Posune vpusti o vektor v půdorysu (mm); musí zůstat ve své desce. Deska stojí.',
  group: 'Plochá střecha',
  params: S.object({ drainIds: IDS, vector: S.point }, ['drainIds', 'vector']),
  run(model, p) {
    const out = p.drainIds.map((id) => {
      const d = drainOf(model, id);
      const point = { x: d.point.x + p.vector.x, y: d.point.y + p.vector.y };
      return { ...d, point: inside(slabOf(model, d.hostId), point) };
    });
    return { model: putDrains(model, out) };
  },
});

export const drainUpdate = defineCommand<{ drainIds: Id[]; diameter?: number; typeId?: Id | null }>({
  name: 'drain.update',
  label: 'Vlastnosti vpusti',
  description:
    'Změní vpustem jmenovitou světlost DN (mm) nebo typ (typeId z drainType.create; null = bez typu). ' +
    'S typem platí DN typu.',
  group: 'Plochá střecha',
  params: S.object(
    {
      drainIds: IDS,
      diameter: S.number('DN (mm)', { exclusiveMinimum: 0 }),
      typeId: { oneOf: [S.id, { type: 'null' }] } satisfies JsonSchema,
    },
    ['drainIds'],
  ),
  run(model, p) {
    const type = p.typeId ? drainTypeOf(model, p.typeId) : null;
    const out = p.drainIds.map((id) => {
      const { typeId: _t, ...d } = drainOf(model, id);
      const diameter = type?.diameter ?? p.diameter ?? d.diameter;
      const keep = p.typeId === undefined ? drainOf(model, id).typeId : undefined;
      const typeId = type?.id ?? keep;
      return { ...d, diameter, ...(typeId && { typeId }) };
    });
    return { model: putDrains(model, out) };
  },
});

export const drainDelete = defineCommand<{ drainIds: Id[] }>({
  name: 'drain.delete',
  label: 'Smazat vpusť',
  description: 'Smaže vpusti; spád desky se přepočte ke zbylým (bez vpusti je spádová vrstva rovná).',
  group: 'Plochá střecha',
  params: S.object({ drainIds: IDS }, ['drainIds']),
  run(model, p) {
    p.drainIds.forEach((id) => drainOf(model, id));
    return { model: removeDrains(model, p.drainIds) };
  },
});

export const FLAT_ROOF_COMMANDS = [
  slabSetDrainage,
  drainPlace,
  drainMove,
  drainUpdate,
  drainDelete,
  ...DRAIN_TYPE_COMMANDS,
  slabAddDrainageLine,
  slabRemoveDrainageLine,
  scupperPlace,
  projectSetDrainageRules,
  slabTypeLoad,
  slabSetEdgeStrip,
] as const;
