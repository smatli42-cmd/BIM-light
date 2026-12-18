// Doplňky stolu (atyp A4, navrh-atyp-nabytek-2 kap. 5 A4 bod 4, Rozhodl Code 10): průchodka kabelů ø 60 / 80
// klikem na desku, výklopný blok zásuvek 3× 230 V + 2× USB, zásuvka pod deskou, kabelový žlab. Bod je
// v půdorysu stolu (lokální x od levého předního rohu desky, y dozadu). Přidat, upravit, odebrat – jeden krok Zpět.
import {
  ACCESSORY_KINDS,
  ACCESSORY_NAMES,
  accessoryFits,
  nextAccessoryId,
  tableTop,
  type AccessoryKind,
  type TableAccessory,
} from '../../cabinet/accessories.ts';
import { rebuildTable } from '../../cabinet/table-build.ts';
import { isTable } from '../../cabinet/table.ts';
import type { Cabinet } from '../../cabinet/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { cabinetOf, GROUP, putCabinet } from './shared.ts';

const FIELDS: Record<string, JsonSchema> = {
  point: {
    ...S.point,
    description: 'střed doplňku v půdorysu stolu (x od levého předního rohu desky, y dozadu)',
  },
  diameter: S.number('průchodka: průměr 60 nebo 80 (mm), výchozí 60', { minimum: 30, maximum: 120 }),
  width: S.number('rozměr po šířce stolu (mm): blok 420, zásuvka 500, žlab 800', { minimum: 50 }),
  depth: S.number('rozměr do hloubky (mm): blok 130, zásuvka 400, žlab 130', { minimum: 50 }),
  height: S.number('výška tělesa pod deskou (mm): blok 100, zásuvka 90, žlab 100', {
    minimum: 20,
    maximum: 400,
  }),
};

interface AccIn {
  point?: Vec2;
  diameter?: number;
  width?: number;
  depth?: number;
  height?: number;
}

function tableOf(m: Model, id: Id): Cabinet {
  const c = cabinetOf(m, id);
  if (!isTable(c)) fail('invalid', `${c.name} není stůl – doplňky patří na stůl (cabinet.createTable)`);
  return c;
}

/** Doplněk s novými hodnotami; musí ležet na desce. */
function placed(c: Cabinet, a: TableAccessory, p: AccIn): TableAccessory {
  const out: TableAccessory = {
    ...a,
    ...(p.point && { x: Math.round(p.point.x), y: Math.round(p.point.y) }),
    ...(p.diameter !== undefined && { diameter: Math.round(p.diameter) }),
    ...(p.width !== undefined && { width: Math.round(p.width) }),
    ...(p.depth !== undefined && { depth: Math.round(p.depth) }),
    ...(p.height !== undefined && { height: Math.round(p.height) }),
  };
  const top = tableTop(c) ?? fail('invalid', 'Stůl nemá desku – doplněk není kam dát');
  if (!accessoryFits(top, out, c.table?.shape === 'round'))
    fail('invalid', `${ACCESSORY_NAMES[a.kind]} se do desky nevejde – posuň bod dál od hrany`);
  return out;
}

const withList = (m: Model, c: Cabinet, list: TableAccessory[]) => {
  const { accessories: _a, ...rest } = c;
  const next: Cabinet = list.length ? { ...rest, accessories: list } : rest;
  const t = c.table ?? fail('invalid', 'Doplňky má jen stůl');
  return putCabinet(m, rebuildTable(m, next, t));
};

export const cabinetAddAccessory = defineCommand<AccIn & { cabinetId: Id; kind: AccessoryKind; point: Vec2 }>(
  {
    name: 'cabinet.addAccessory',
    label: 'Doplněk stolu',
    description:
      'Přidá doplněk stolu cabinetId v bodě point (půdorys stolu): grommet = průchodka kabelů (kruhový výřez ' +
      'ø 60 / 80), powerBlock = výklopný blok zásuvek 3× 230 V + 2× USB v desce, drawer = zásuvka pod deskou ' +
      '(500 × 400), cableTray = kabelový žlab pod deskou. Ve výpisu dílců je řádkem kování; vrací id doplňku.',
    group: GROUP,
    examples: [
      { cabinetId: 'CABINET_ID', kind: 'grommet', point: { x: 1400, y: 700 } },
      { cabinetId: 'CABINET_ID', kind: 'drawer', point: { x: 400, y: 260 } },
    ],
    params: S.object({ cabinetId: S.id, kind: S.enumOf(ACCESSORY_KINDS, 'druh doplňku'), ...FIELDS }, [
      'cabinetId',
      'kind',
      'point',
    ]),
    run(model, p) {
      const c = tableOf(model, p.cabinetId);
      const list = c.accessories ?? [];
      const a = placed(c, { id: nextAccessoryId(list), kind: p.kind, x: 0, y: 0 }, p);
      return { model: withList(model, c, [...list, a]), created: [a.id] };
    },
  },
);

export const cabinetUpdateAccessory = defineCommand<AccIn & { cabinetId: Id; accessoryId: string }>({
  name: 'cabinet.updateAccessory',
  label: 'Upravit doplněk stolu',
  description: 'Posune nebo změní doplněk stolu (bod, průměr průchodky, rozměry bloku, zásuvky, žlabu).',
  group: GROUP,
  examples: [{ cabinetId: 'CABINET_ID', accessoryId: 'o1', diameter: 80 }],
  params: S.object(
    { cabinetId: S.id, accessoryId: { type: 'string', description: 'id doplňku (o1…)' }, ...FIELDS },
    ['cabinetId', 'accessoryId'],
  ),
  run(model, p) {
    const c = tableOf(model, p.cabinetId);
    const list = c.accessories ?? [];
    const old =
      list.find((a) => a.id === p.accessoryId) ?? fail('not-found', `Doplněk ${p.accessoryId} ve stole není`);
    const a = placed(c, old, p);
    return {
      model: withList(
        model,
        c,
        list.map((x) => (x.id === a.id ? a : x)),
      ),
    };
  },
});

export const cabinetRemoveAccessory = defineCommand<{ cabinetId: Id; accessoryId: string }>({
  name: 'cabinet.removeAccessory',
  label: 'Odebrat doplněk stolu',
  description: 'Odebere doplněk stolu (průchodka zmizí i s výřezem v desce).',
  group: GROUP,
  examples: [{ cabinetId: 'CABINET_ID', accessoryId: 'o1' }],
  params: S.object({ cabinetId: S.id, accessoryId: { type: 'string', description: 'id doplňku' } }, [
    'cabinetId',
    'accessoryId',
  ]),
  run(model, p) {
    const c = tableOf(model, p.cabinetId);
    const list = c.accessories ?? [];
    if (!list.some((a) => a.id === p.accessoryId))
      fail('not-found', `Doplněk ${p.accessoryId} ve stole není`);
    return {
      model: withList(
        model,
        c,
        list.filter((a) => a.id !== p.accessoryId),
      ),
    };
  },
});
