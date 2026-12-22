// Příkazy: typy střech (editor typů, záložka Střechy) – kopie, úpravy (název, značka, skladba), smazání
// a vrstvy skladby (společné příkazy jako u desek). Skladba je sdílená položka projektu (koncepce rozhraní
// 11a) a musí být „pro střechu“. Vrstvy odspodu; referenční rovina = spodní líc nosné vrstvy (krokve).
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { roofTypeUsage } from '../../roof/queries.ts';
import type { RoofType } from '../../roof/types.ts';
import { typeLayerCommands } from '../composition/type-layers.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { roofTypeOf } from './shared.ts';

const GROUP = 'Typ střechy';
const put = (m: Model, t: RoofType): Model => ({ ...m, roofTypes: { ...m.roofTypes, [t.id]: t } });

function compositionOfType(m: Model, typeId: Id) {
  const t = roofTypeOf(m, typeId);
  return m.compositions[t.compositionId] ?? fail('not-found', `Skladba ${t.compositionId} neexistuje`);
}

export const roofTypeDuplicate = defineCommand<{ typeId: Id; name?: string; ownComposition?: boolean }>({
  name: 'roofType.duplicate',
  label: 'Duplikovat typ střechy',
  description:
    'Vytvoří kopii typu střechy. Bez ownComposition sdílí kopie stejnou skladbu (úprava vrstev platí pro ' +
    'oba); s ownComposition: true dostane vlastní kopii skladby (jako Duplikovat v editoru typů). Kopie ' +
    'nemá odkaz na knihovnu.',
  group: GROUP,
  params: S.object(
    {
      typeId: S.id,
      name: { type: 'string' },
      ownComposition: { type: 'boolean', description: 'vlastní kopie skladby' },
    },
    ['typeId'],
  ),
  run(model, p, ctx) {
    const { source: _s, ...t } = roofTypeOf(model, p.typeId);
    const name = p.name ?? `${t.name} – kopie`;
    let m = model;
    let compositionId = t.compositionId;
    if (p.ownComposition) {
      const c = compositionOfType(model, t.id);
      compositionId = ctx.newId();
      m = { ...m, compositions: { ...m.compositions, [compositionId]: { ...c, id: compositionId, name } } };
    }
    const copy: RoofType = { ...t, id: ctx.newId(), name, compositionId };
    return { model: put(m, copy), created: [copy.id] };
  },
});

export const roofTypeUpdate = defineCommand<{ typeId: Id; name?: string; mark?: string; compositionId?: Id }>(
  {
    name: 'roofType.update',
    label: 'Upravit typ střechy',
    description:
      'Změní typ střechy: název, značku (např. R1), skladbu (compositionId, musí být „pro střechu“; změní ' +
      'tloušťku všech střech typu – referenční rovina zůstane, vrstvy se počítají od ní).',
    group: GROUP,
    params: S.object(
      { typeId: S.id, name: { type: 'string' }, mark: { type: 'string' }, compositionId: S.id },
      ['typeId'],
    ),
    run(model, { typeId, ...p }) {
      const t = roofTypeOf(model, typeId);
      if (p.name !== undefined && !p.name.trim()) fail('invalid', 'Název typu nesmí být prázdný');
      if (p.compositionId) {
        const c =
          model.compositions[p.compositionId] ?? fail('not-found', `Skladba ${p.compositionId} neexistuje`);
        if (!c.use.roof) fail('invalid', `Skladba „${c.name}“ není určená pro střechu`);
      }
      return { model: put(model, { ...t, ...p }) };
    },
  },
);

export const roofTypeDelete = defineCommand<{ typeId: Id }>({
  name: 'roofType.delete',
  label: 'Smazat typ střechy',
  description:
    'Smaže typ střechy, který žádná střecha ani typ vikýře nepoužívá (skladba zůstane v projektu).',
  group: GROUP,
  params: S.object({ typeId: S.id }, ['typeId']),
  run(model, p) {
    const t = roofTypeOf(model, p.typeId);
    const n = roofTypeUsage(model, t.id);
    if (n) fail('invalid', `Typ „${t.name}“ používá ${n} střech nebo typů vikýře`);
    const { [t.id]: _gone, ...roofTypes } = model.roofTypes;
    return { model: { ...model, roofTypes } };
  },
});

export const [roofTypeAddLayer, roofTypeRemoveLayer, roofTypeMoveLayer, roofTypeUpdateLayer] =
  typeLayerCommands({
    prefix: 'roofType',
    group: GROUP,
    noun: 'střechy',
    compositionOf: compositionOfType,
    effect:
      'Referenční rovina (spodní líc nosné vrstvy, krokve) i referenční čára střechy zůstanou; vrstvy pod ' +
      'nosnou rostou dolů, nad ní nahoru.',
  });
