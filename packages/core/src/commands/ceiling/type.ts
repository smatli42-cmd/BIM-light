// Příkazy typů podhledů (skladby PO1…): nový typ, úprava, kopie, smazání s náhradou a vyčištění.
import {
  CEILING_FINISHES,
  CEILING_GRID_KINDS,
  CEILING_HANGERS,
  ceilingTypeIds,
  type Ceiling,
  type CeilingFinish,
  type CeilingGrid,
  type CeilingPanel,
  type CeilingType,
  type CeilingTypeLayer,
} from '../../ceiling/types.ts';
import type { Id, IdGenerator } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { omitIds } from '../../model/update.ts';
import { putBoxes } from '../beam-box/shared.ts';
import { S } from '../schema.ts';
import { keptTypes } from '../type-library/kept.ts';
import { defineCommand, fail } from '../types.ts';
import { levelsOf, levelTyped, withLevels } from './level-shared.ts';
import {
  ceilingOf,
  ceilingTypeOf,
  ensureCeilingType,
  freeCeilingMark,
  freeCeilingTypeName,
  GROUP,
  putCeilings,
  putCeilingType,
  TYPE_SCHEMA,
} from './shared.ts';

const SPACING = { minimum: 50, maximum: 5000 };
const FIELDS = {
  name: { type: 'string' as const, description: 'název typu' },
  mark: { type: 'string' as const, description: 'značka (PO1…)' },
  size: { type: 'string' as const, description: 'krátká míra na dlaždici, např. 2 × 12,5 mm' },
  layers: {
    type: 'array' as const,
    minItems: 1,
    items: S.object(
      {
        name: { type: 'string', description: 'název vrstvy' },
        materialId: S.id,
        thickness: S.number('tloušťka (mm)', { minimum: 0.1, maximum: 500 }),
      },
      ['name', 'materialId', 'thickness'],
    ),
    description: 'vrstvy zdola nahoru (první je viditelná); nahradí celý seznam',
  },
  grid: S.object(
    {
      kind: S.enumOf(
        CEILING_GRID_KINDS,
        'single = CD v jedné rovině, double = CD ve dvou rovinách, timber = dřevěné latě, span = rozpětí bez závěsů, tee = viditelný T rošt',
      ),
      spacing: S.number('rozteč profilů (mm)', SPACING),
      hanger: S.enumOf(CEILING_HANGERS, 'závěs: direct = přímý, nonius = noniový, wire = drátový'),
      hangerSpacing: S.number('rozteč závěsů (mm)', SPACING),
    },
    [],
  ),
  finish: S.enumOf([...CEILING_FINISHES, 'none'], 'tmelení sádrokartonu; none = netmelí se'),
  panel: {
    oneOf: [
      S.object(
        {
          kind: S.enumOf(['tile'], 'kazety'),
          width: S.number('šířka (mm)', SPACING),
          length: S.number('délka (mm)', SPACING),
        },
        ['kind', 'width', 'length'],
      ),
      S.object(
        {
          kind: S.enumOf(['slat'], 'lamely'),
          width: S.number('šířka lamely (mm)', { minimum: 5, maximum: 1000 }),
          gap: S.number('mezera (mm)', { minimum: 0, maximum: 1000 }),
        },
        ['kind', 'width', 'gap'],
      ),
      S.object(
        {
          kind: S.enumOf(['perforated'], 'děrovaná akustická deska'),
          hole: S.number('průměr díry (mm)', { minimum: 1, maximum: 100 }),
          pitch: S.number('rozteč děr (mm)', { minimum: 2, maximum: 500 }),
        },
        ['kind', 'hole', 'pitch'],
      ),
      S.object({ kind: S.enumOf(['none'], 'bez dělení') }, ['kind']),
    ],
    description: 'viditelné dělení plochy',
  },
  minDrop: S.number('nejmenší snížení pod stropem, do kterého se rošt vejde (mm)', {
    minimum: 0,
    maximum: 1000,
  }),
};

interface Fields {
  name?: string;
  mark?: string;
  size?: string;
  layers?: CeilingTypeLayer[];
  grid?: Partial<CeilingGrid>;
  finish?: CeilingFinish | 'none';
  panel?: CeilingPanel | { kind: 'none' };
  minDrop?: number;
}

const usedBy = (m: Model, typeId: Id): Ceiling[] =>
  Object.values(m.ceilings).filter((c) => ceilingTypeIds(c).includes(typeId));

const boxesOf = (m: Model, typeId: Id) => Object.values(m.beamBoxes).filter((b) => b.typeId === typeId);

/** Podhled i jeho úrovně přejdou z typu na jiný. */
function retyped(c: Ceiling, from: Id, to: Id): Ceiling {
  const next = c.typeId === from ? { ...c, typeId: to } : c;
  return withLevels(
    next,
    levelsOf(c).map((l) => (l.typeId ? levelTyped(next, l, l.typeId === from ? to : l.typeId) : l)),
  );
}

function copied(m: Model, from: CeilingType, newId: IdGenerator): CeilingType {
  const { source: _s, ...rest } = from;
  return {
    ...rest,
    id: newId(),
    name: freeCeilingTypeName(m, `${from.name} (kopie)`),
    mark: freeCeilingMark(m, from.mark),
  };
}

function applied(m: Model, t: CeilingType, p: Fields): CeilingType {
  const mark = p.mark?.trim();
  if (mark && Object.values(m.ceilingTypes).some((x) => x.id !== t.id && x.mark === mark))
    fail('invalid', `Značku ${mark} už má jiný typ podhledu`);
  for (const l of p.layers ?? [])
    if (!m.materials[l.materialId]) fail('not-found', `Materiál ${l.materialId} neexistuje`);
  const { finish, panel, ...rest } = t;
  const nextFinish = p.finish ?? finish;
  const nextPanel = p.panel ?? panel;
  return {
    ...rest,
    name: p.name?.trim() || t.name,
    mark: mark || t.mark,
    size: p.size?.trim() || t.size,
    layers: p.layers ?? t.layers,
    grid: { ...t.grid, ...p.grid },
    minDrop: p.minDrop ?? t.minDrop,
    ...(nextFinish && nextFinish !== 'none' && { finish: nextFinish }),
    ...(nextPanel && nextPanel.kind !== 'none' && { panel: nextPanel }),
  };
}

export const ceilingTypeCreate = defineCommand<Fields & { from?: string }>({
  name: 'ceilingType.create',
  label: 'Nový typ podhledu',
  description:
    'Založí skladbu podhledu podle vzoru from (klíč knihovny, nebo id typu v projektu) a přepíše zadaná pole.',
  group: GROUP,
  examples: [{ from: 'po1', name: 'SDK hladký 15', size: '15 mm' }],
  params: S.object({ from: TYPE_SCHEMA, ...FIELDS }, []),
  run(model, p, ctx) {
    const src = ensureCeilingType(model, p.from, ctx.newId);
    // Vzor z knihovny, který v projektu ještě nebyl, je rovnou nový typ.
    const fresh = !model.ceilingTypes[src.type.id];
    const t = applied(src.model, fresh ? src.type : copied(src.model, src.type, ctx.newId), p);
    return { model: putCeilingType(src.model, t), created: [t.id] };
  },
});

export const ceilingTypeUpdate = defineCommand<Fields & { typeId: Id }>({
  name: 'ceilingType.update',
  label: 'Upravit typ podhledu',
  description:
    'Změní skladbu podhledu (vrstvy, rošt, závěsy, tmelení); platí pro všechny podhledy tohoto typu. V grid stačí ' +
    'jen pole, která se mění.',
  group: GROUP,
  examples: [{ typeId: 'CEILING_TYPE_ID', grid: { hanger: 'nonius' }, finish: 'Q4' }],
  params: S.object({ typeId: S.id, ...FIELDS }, ['typeId']),
  run: (model, p) => ({
    model: putCeilingType(model, applied(model, ceilingTypeOf(model, p.typeId), p)),
  }),
});

export const ceilingTypeDuplicate = defineCommand<{
  typeId: Id;
  name?: string;
  mark?: string;
  ceilingIds?: Id[];
}>({
  name: 'ceilingType.duplicate',
  label: 'Duplikovat typ podhledu',
  description:
    'Zkopíruje typ podhledu (další volná značka); ceilingIds = podhledy, které rovnou přejdou na kopii („upravit jen kopii“).',
  group: GROUP,
  params: S.object(
    {
      typeId: S.id,
      name: FIELDS.name,
      mark: FIELDS.mark,
      ceilingIds: { type: 'array', items: S.id, description: 'podhledy, které přejdou na kopii' },
    },
    ['typeId'],
  ),
  run(model, p, ctx) {
    const from = ceilingTypeOf(model, p.typeId);
    const t = applied(model, copied(model, from, ctx.newId), {
      ...(p.name && { name: p.name }),
      ...(p.mark && { mark: p.mark }),
    });
    const list = (p.ceilingIds ?? []).map((id) => ceilingOf(model, id));
    if (list.some((c) => !ceilingTypeIds(c).includes(from.id)))
      fail('invalid-params', `Některý podhled není typu „${from.name}“`);
    const moved = list.map((c) => retyped(c, from.id, t.id));
    return { model: putCeilings(putCeilingType(model, t), moved), created: [t.id] };
  },
});

export const ceilingTypeDelete = defineCommand<{ typeId: Id; replacementId?: Id }>({
  name: 'ceilingType.delete',
  label: 'Smazat typ podhledu',
  description:
    'Smaže typ podhledu. Používaný typ jen s náhradou replacementId, na kterou jeho podhledy přejdou.',
  group: GROUP,
  params: S.object({ typeId: S.id, replacementId: S.id }, ['typeId']),
  run(model, p) {
    const t = ceilingTypeOf(model, p.typeId);
    const used = usedBy(model, t.id);
    const boxes = boxesOf(model, t.id);
    if (used.length + boxes.length && !p.replacementId)
      fail(
        'invalid',
        `Typ „${t.name}“ používá ${used.length + boxes.length} podhledů a kaslíků; zvol náhradu`,
      );
    if (p.replacementId === t.id) fail('invalid', 'Náhrada musí být jiný typ');
    const to = p.replacementId ? ceilingTypeOf(model, p.replacementId).id : t.id;
    const m = putCeilings(
      putBoxes(
        model,
        boxes.map((b) => ({ ...b, typeId: to })),
      ),
      used.map((c) => retyped(c, t.id, to)),
    );
    return { model: { ...m, ceilingTypes: omitIds(m.ceilingTypes, [t.id]) } };
  },
});

export const ceilingTypePurgeUnused = defineCommand<Record<string, never>>({
  name: 'ceilingType.purgeUnused',
  label: 'Vyčistit nepoužité typy podhledů',
  description:
    'Smaže typy podhledů, které nepoužívá žádný podhled ani kaslík (jako Purge v Revitu). Jeden typ v projektu vždy zůstane.',
  group: GROUP,
  params: S.object({}, []),
  run: (m) => ({
    model: {
      ...m,
      ceilingTypes: keptTypes(m.ceilingTypes, (id) => usedBy(m, id).length + boxesOf(m, id).length > 0),
    },
  }),
});
