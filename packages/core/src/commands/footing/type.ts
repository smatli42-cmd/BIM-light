// Příkazy typů základů (návrh kap. 7): nový typ z knihovny nebo z jiného typu, úprava částí, kopie, smazání.
import { FOOTING_AXES, type FootingPart, type FootingType, type FootingWidth } from '../../footing/types.ts';
import type { Id, IdGenerator } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { omitIds } from '../../model/update.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import {
  checkDepth,
  ensureFootingType,
  footingOf,
  footingTypeOf,
  freeFootingMark,
  freeFootingTypeName,
  GROUP,
  putFootings,
  putFootingType,
  TYPE_SCHEMA,
} from './shared.ts';

const MM = { minimum: 0, maximum: 10000 };
const WIDTH = {
  oneOf: [
    S.object(
      {
        from: S.enumOf(['host'], 'podle nosné vrstvy stěny'),
        left: S.number('přesah ven (mm)', { minimum: -5000, maximum: 5000 }),
        right: S.number('přesah dovnitř (mm)', { minimum: -5000, maximum: 5000 }),
        min: S.number('nejméně (mm)', MM),
      },
      ['from', 'left', 'right', 'min'],
    ),
    S.object({ fixed: S.number('pevná šířka (mm)', { minimum: 1, maximum: 10000 }) }, ['fixed']),
  ],
  description: 'šířka: {from: host, left, right, min}, nebo {fixed}',
};
const PART = S.object(
  {
    id: { type: 'string', description: 'id části při úpravě; chybí = nová část' },
    name: { type: 'string', description: 'název části' },
    materialId: S.id,
    profile: S.enumOf(['rect', 'step'], 'rect = obdélník, step = horní polovina užší (topWidth)'),
    width: WIDTH,
    topWidth: WIDTH,
    height: {
      oneOf: [S.number('výška (mm)', { minimum: 1, maximum: 10000 }), { type: 'string', enum: ['rest'] }],
      description: 'výška, nebo rest = zbytek po ostatních částech',
    },
    module: S.number('modul výšky zbytku (tvárnice, mm)', { minimum: 1, maximum: 5000 }),
    formwork: { type: 'boolean', description: 'ztracené bednění (vykazuje se v m²)' },
  },
  ['name', 'materialId', 'width', 'height'],
);

type PartInput = Omit<FootingPart, 'id' | 'profile'> & { id?: Id; profile?: 'rect' | 'step' };
interface Fields {
  name?: string;
  mark?: string;
  parts?: PartInput[];
  axis?: FootingType['axis'];
  endExtension?: number;
  concreteClass?: string;
  pour?: FootingType['pour'];
}

const FIELDS = {
  name: { type: 'string' as const, description: 'název typu' },
  mark: { type: 'string' as const, description: 'značka (Z1…)' },
  parts: { type: 'array' as const, minItems: 1, items: PART, description: 'části shora dolů' },
  axis: S.enumOf([...FOOTING_AXES], 'osa pasu vůči nosné vrstvě stěny'),
  endExtension: S.number('přesah volného konce za stěnu (mm)', MM),
  concreteClass: { type: 'string' as const, description: 'třída betonu, např. C16/20 – XC2' },
  pour: S.enumOf(['formwork', 'pit'], 'betonáž do bednění (výkop + 600 mm), nebo do výkopu (pit)'),
};

const widthOk = (w: FootingWidth) => ('fixed' in w ? w.fixed > 0 : w.min > 0 || w.left + w.right > -100);

function checkedParts(m: Model, list: readonly PartInput[], newId: IdGenerator): FootingPart[] {
  if (list.filter((p) => p.height === 'rest').length > 1)
    fail('invalid', 'Zbytek výšky smí mít jen jedna část');
  return list.map((p) => {
    if (!m.materials[p.materialId]) fail('not-found', `Materiál ${p.materialId} neexistuje`);
    if (p.profile === 'step' && !p.topWidth)
      fail('invalid', `Stupňovitá část „${p.name}“ potřebuje topWidth`);
    if (!widthOk(p.width)) fail('invalid', `Část „${p.name}“ má zápornou šířku`);
    return { ...p, id: p.id ?? newId(), profile: p.profile ?? 'rect' };
  });
}

function applied(m: Model, t: FootingType, p: Fields, newId: IdGenerator): FootingType {
  const mark = p.mark?.trim();
  if (mark && Object.values(m.footingTypes).some((x) => x.id !== t.id && x.mark === mark))
    fail('invalid', `Značku ${mark} už má jiný typ základu`);
  return {
    ...t,
    name: p.name?.trim() || t.name,
    mark: mark || t.mark,
    parts: p.parts ? checkedParts(m, p.parts, newId) : t.parts,
    axis: p.axis ?? t.axis,
    endExtension: p.endExtension ?? t.endExtension,
    concreteClass: p.concreteClass?.trim() || t.concreteClass,
    pour: p.pour ?? t.pour,
  };
}

const usedBy = (m: Model, typeId: Id) => Object.values(m.footings).filter((f) => f.typeId === typeId);

/** Kopie typu s volnou značkou a názvem. */
function copied(m: Model, from: FootingType, newId: IdGenerator): FootingType {
  const { source: _s, ...rest } = from;
  return {
    ...rest,
    id: newId(),
    name: freeFootingTypeName(m, `${from.name} (kopie)`),
    mark: freeFootingMark(m, from.mark),
    parts: from.parts.map((p) => ({ ...p, id: newId() })),
  };
}

export const footingTypeCreate = defineCommand<Fields & { from?: string }>({
  name: 'footingType.create',
  label: 'Nový typ základu',
  description:
    'Založí typ základu podle vzoru from (klíč knihovny, nebo id typu v projektu) a přepíše zadaná pole. Části ' +
    'jdou shora dolů: šířka podle nosné vrstvy stěny s přesahy a nejmenší šířkou, výška v mm nebo zbytek.',
  group: GROUP,
  examples: [{ from: 'strip-400', name: 'Pas 450' }],
  params: S.object({ from: TYPE_SCHEMA, ...FIELDS }, []),
  run(model, p, ctx) {
    const src = ensureFootingType(model, p.from, ctx.newId);
    // Vzor z knihovny, který v projektu ještě nebyl, je rovnou nový typ.
    const fresh = !model.footingTypes[src.type.id];
    const base = fresh ? src.type : copied(src.model, src.type, ctx.newId);
    const t = applied(src.model, base, p, ctx.newId);
    return { model: putFootingType(src.model, t), created: [t.id] };
  },
});

export const footingTypeUpdate = defineCommand<Fields & { typeId: Id }>({
  name: 'footingType.update',
  label: 'Upravit typ základu',
  description: 'Změní typ základu; všechny základy tohoto typu se přepočítají (ruční úpravy kusů zůstanou).',
  group: GROUP,
  examples: [{ typeId: 'FOOTING_TYPE_ID', endExtension: 200, pour: 'pit' }],
  params: S.object({ typeId: S.id, ...FIELDS }, ['typeId']),
  run(model, p, ctx) {
    const t = applied(model, footingTypeOf(model, p.typeId), p, ctx.newId);
    const m = putFootingType(model, t);
    checkDepth(
      m,
      usedBy(m, t.id).map((f) => f.id),
    );
    return { model: m };
  },
});

export const footingTypeDuplicate = defineCommand<{
  typeId: Id;
  name?: string;
  mark?: string;
  footingIds?: Id[];
}>({
  name: 'footingType.duplicate',
  label: 'Duplikovat typ základu',
  description:
    'Zkopíruje typ základu (další volná značka); footingIds = základy, které rovnou přejdou na kopii („upravit jen kopii“).',
  group: GROUP,
  params: S.object(
    {
      typeId: S.id,
      name: FIELDS.name,
      mark: FIELDS.mark,
      footingIds: { type: 'array', items: S.id, description: 'základy, které přejdou na kopii' },
    },
    ['typeId'],
  ),
  run(model, p, ctx) {
    const from = footingTypeOf(model, p.typeId);
    const t = applied(model, copied(model, from, ctx.newId), { ...p }, ctx.newId);
    const moved = (p.footingIds ?? []).map((id) => ({ ...footingOf(model, id), typeId: t.id }));
    return { model: putFootings(putFootingType(model, t), moved), created: [t.id] };
  },
});

export const footingTypeDelete = defineCommand<{ typeId: Id; replacementId?: Id }>({
  name: 'footingType.delete',
  label: 'Smazat typ základu',
  description:
    'Smaže typ základu. Používaný typ jen s náhradou replacementId, na kterou jeho základy přejdou.',
  group: GROUP,
  params: S.object({ typeId: S.id, replacementId: S.id }, ['typeId']),
  run(model, p) {
    const t = footingTypeOf(model, p.typeId);
    const used = usedBy(model, t.id);
    if (used.length && !p.replacementId)
      fail('invalid', `Typ „${t.name}“ používá ${used.length} základů; zvol náhradu`);
    if (p.replacementId === t.id) fail('invalid', 'Náhrada musí být jiný typ');
    const to = p.replacementId ? footingTypeOf(model, p.replacementId).id : t.id;
    const m = putFootings(
      model,
      used.map((f) => ({ ...f, typeId: to })),
    );
    return { model: { ...m, footingTypes: omitIds(m.footingTypes, [t.id]) } };
  },
});
