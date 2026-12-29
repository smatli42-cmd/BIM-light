// Typy vpustí (STAV-plocha-strecha P3, bod 1; Rozhodl Code P3-1): položka projektu s názvem (značka V1…),
// druhem a DN. Vpusť na typ odkazuje `typeId`; smazání typu nechá vpusti bez typu se stejným DN.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { DRAIN_KINDS, type DrainKind, type DrainType } from '../../flat-roof/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

export const drainTypeOf = (m: Model, id: Id): DrainType =>
  m.drainTypes[id] ?? fail('not-found', `Typ vpusti ${id} neexistuje`);

const putType = (m: Model, t: DrainType): Model => ({ ...m, drainTypes: { ...m.drainTypes, [t.id]: t } });

const PROPS = {
  name: { type: 'string', description: 'název typu (značka)', minLength: 1 } as const,
  kind: S.enumOf(
    DRAIN_KINDS,
    'single = jednoúrovňová, double = dvouúrovňová, heated = vyhřívaná, siphonic = podtlaková',
  ),
  diameter: S.number('jmenovitá světlost DN (mm)', { exclusiveMinimum: 0 }),
};

export const drainTypeCreate = defineCommand<{ name: string; kind?: DrainKind; diameter?: number }>({
  name: 'drainType.create',
  label: 'Nový typ vpusti',
  description:
    'Vytvoří typ vpusti ploché střechy: name = značka ve výkresu a výkazu (V1, V2…), kind = druh (výchozí ' +
    'double = dvouúrovňová), diameter = DN (výchozí 100). Vpusti se typ přiřadí drain.update {typeId}.',
  group: 'Plochá střecha',
  params: S.object(PROPS, ['name']),
  run(model, p, ctx) {
    const t: DrainType = {
      id: ctx.newId(),
      name: p.name,
      kind: p.kind ?? 'double',
      diameter: p.diameter ?? 100,
    };
    return { model: putType(model, t), created: [t.id] };
  },
});

export const drainTypeUpdate = defineCommand<{
  typeId: Id;
  name?: string;
  kind?: DrainKind;
  diameter?: number;
}>({
  name: 'drainType.update',
  label: 'Upravit typ vpusti',
  description: 'Změní název, druh nebo DN typu vpusti; vpusti s tímto typem změnu převezmou.',
  group: 'Plochá střecha',
  params: S.object({ typeId: S.id, ...PROPS }, ['typeId']),
  run(model, { typeId, ...p }) {
    return { model: putType(model, { ...drainTypeOf(model, typeId), ...p }) };
  },
});

export const drainTypeDelete = defineCommand<{ typeId: Id }>({
  name: 'drainType.delete',
  label: 'Smazat typ vpusti',
  description: 'Smaže typ vpusti; vpusti s ním zůstanou bez typu s DN typu.',
  group: 'Plochá střecha',
  params: S.object({ typeId: S.id }, ['typeId']),
  run(model, p) {
    const t = drainTypeOf(model, p.typeId);
    const drains = Object.fromEntries(
      Object.entries(model.drains).map(([id, d]) => {
        if (d.typeId !== t.id) return [id, d];
        const { typeId: _t, ...rest } = d;
        return [id, { ...rest, diameter: t.diameter }];
      }),
    );
    const { [t.id]: _x, ...drainTypes } = model.drainTypes;
    return { model: { ...model, drains, drainTypes } };
  },
});

export const DRAIN_TYPE_COMMANDS = [drainTypeCreate, drainTypeUpdate, drainTypeDelete] as const;
