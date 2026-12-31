// Příkazy: typy střech (editor typů, záložka Střechy) – kopie, úpravy (název, značka, skladba), smazání
// a vrstvy skladby (společné příkazy jako u desek). Skladba je sdílená položka projektu (koncepce rozhraní
// 11a) a musí být „pro střechu“. Vrstvy odspodu; referenční rovina = spodní líc nosné vrstvy (krokve).
import type { Id } from '../../ids/index.ts';
import { putDormerType } from '../../dormer/dormer-type.ts';
import type { Model } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import { allRoofs, roofTypeUsage } from '../../roof/queries.ts';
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

/** Střechy `ids` (vždy typu `from`) přejdou na typ `to`. */
function reassigned(m: Model, ids: readonly Id[], from: RoofType, to: Id): Model {
  const roofs = allRoofs(m).filter((r) => ids.includes(r.id) && r.typeId === from.id);
  if (roofs.length !== new Set(ids).size) fail('invalid-params', `Některá střecha není typu „${from.name}“`);
  return putElements(
    m,
    roofs.map((r) => ({ ...r, typeId: to })),
  );
}

interface DuplicateParams {
  typeId: Id;
  name?: string;
  mark?: string;
  ownComposition?: boolean;
  roofIds?: Id[];
}

export const roofTypeDuplicate = defineCommand<DuplicateParams>({
  name: 'roofType.duplicate',
  label: 'Duplikovat typ střechy',
  description:
    'Vytvoří kopii typu střechy. Bez ownComposition sdílí kopie stejnou skladbu (úprava vrstev platí pro ' +
    'oba); s ownComposition: true dostane vlastní kopii skladby (jako Duplikovat v editoru typů). Kopie ' +
    'nemá odkaz na knihovnu. mark = značka kopie (jinak stejná); roofIds = střechy tohoto typu, které rovnou ' +
    'přejdou na kopii („upravit jen kopii“).',
  group: GROUP,
  params: S.object(
    {
      typeId: S.id,
      name: { type: 'string' },
      mark: { type: 'string' },
      ownComposition: { type: 'boolean', description: 'vlastní kopie skladby' },
      roofIds: { type: 'array', items: S.id, description: 'střechy typu, které přejdou na kopii' },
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
    const copy: RoofType = { ...t, id: ctx.newId(), name, mark: p.mark ?? t.mark, compositionId };
    m = put(m, copy);
    return { model: p.roofIds ? reassigned(m, p.roofIds, t, copy.id) : m, created: [copy.id] };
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

/** Střechy a typy vikýřů s typem `from` dostanou typ `to`. */
function replaced(m: Model, from: RoofType, to: Id): Model {
  const ids = allRoofs(m).flatMap((r) => (r.typeId === from.id ? [r.id] : []));
  return Object.values(m.dormerTypes)
    .filter((t) => t.roofTypeId === from.id)
    .reduce((x, t) => putDormerType(x, { ...t, roofTypeId: to }), reassigned(m, ids, from, to));
}

export const roofTypeDelete = defineCommand<{ typeId: Id; replacementId?: Id }>({
  name: 'roofType.delete',
  label: 'Smazat typ střechy',
  description:
    'Smaže typ střechy (skladba zůstane v projektu). Používají-li ho střechy nebo typy vikýře, je nutná náhrada ' +
    'replacementId: dostanou náhradní typ, referenční rovina zůstane. Bez náhrady se smazání odmítne.',
  group: GROUP,
  params: S.object({ typeId: S.id, replacementId: S.id }, ['typeId']),
  run(model, p) {
    const t = roofTypeOf(model, p.typeId);
    const n = roofTypeUsage(model, t.id);
    if (n && !p.replacementId)
      fail('invalid', `Typ „${t.name}“ používá ${n} střech nebo typů vikýře; zvol náhradu`);
    if (p.replacementId === t.id) fail('invalid', 'Náhrada musí být jiný typ');
    const m = p.replacementId ? replaced(model, t, roofTypeOf(model, p.replacementId).id) : model;
    const { [t.id]: _gone, ...roofTypes } = m.roofTypes;
    return { model: { ...m, roofTypes } };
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
      'nosnou rostou dolů, nad ní nahoru. Stane-li se nosnou jiná vrstva, čára se posune a krytina zůstane na místě.',
  });
