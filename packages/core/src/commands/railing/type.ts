// Příkazy: typy zábradlí (Ardit Typ: Madlo, Sloupek, Výplň, Madlo a úseky) a sada pravidel ČSN 74 3305
// (uživatel ji ověří v textu normy – railingRules.update).
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import {
  ensureRailingTypes,
  nextRailingMark,
  putRailingType,
  RAILING_TYPE_LIBRARY,
  railingTypeUsage,
} from '../../railing/library.ts';
import {
  RAILING_INFILLS,
  RAILING_POST_MOUNTS,
  RAILING_POST_ON_TREAD,
  type RailingRules,
  type RailingType,
} from '../../railing/types.ts';
import { POST_PROFILE_KEYS, RAIL_PROFILE_KEYS } from '../../railing/profiles.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { GROUP } from './shared.ts';

interface TypeFields {
  name?: string;
  mark?: string;
  topRail?: Partial<RailingType['topRail']>;
  posts?: Partial<RailingType['posts']>;
  infill?: Partial<RailingType['infill']>;
  extension?: number;
  extensionStart?: number;
  extensionEnd?: number;
  end?: RailingType['end'];
}

const MAT = { oneOf: [S.id, { type: 'null' as const }], description: 'materiál' };

const FIELDS = {
  name: { type: 'string' as const, description: 'název typu' },
  mark: { type: 'string' as const, description: 'značka typu (Z1…)' },
  topRail: S.object(
    {
      profile: S.enumOf(
        RAIL_PROFILE_KEYS,
        'profil madla (railingProfile.list); rozměry a materiál nastaví railingType.setProfile',
      ),
      width: S.number('šířka (u kruhu průměr) mm', { minimum: 5 }),
      depth: S.number('výška průřezu mm', { minimum: 5 }),
      materialId: MAT,
    },
    [],
  ),
  posts: S.object(
    {
      profile: S.enumOf(POST_PROFILE_KEYS, 'profil sloupku (railingProfile.list)'),
      width: S.number('průřez sloupku podél trasy mm (0 = bez sloupků)', { minimum: 0 }),
      depth: S.number('průřez sloupku napříč mm', { minimum: 0 }),
      spacing: S.number('největší rozteč sloupků mm', { minimum: 200 }),
      mount: S.enumOf(
        RAILING_POST_MOUNTS,
        'kotvení sloupku: top = na nášlap shora, side = z boku do schodnice',
      ),
      onTread: S.enumOf(
        RAILING_POST_ON_TREAD,
        'místo sloupku na stupni (stejné na všech): front / middle / back',
      ),
      anchor: S.number('délka kotvení z boku pod nášlap (mm)', { minimum: 0 }),
      materialId: MAT,
    },
    [],
  ),
  infill: S.object(
    {
      kind: S.enumOf(RAILING_INFILLS, 'výplň: bars pruty, cables lanka, glass sklo, panel plech, none'),
      spacing: S.number('pruty: světlá mezera; lanka: rozteč (mm)', { minimum: 0 }),
      size: S.number('průřez prutu / průměr lanka / tloušťka desky (mm)', { minimum: 1 }),
      bottomGap: S.number('spodní mezera nad nášlapem (mm)', { minimum: 0 }),
      materialId: MAT,
    },
    [],
  ),
  extension: S.number('přesah madla na obou koncích najednou (mm)', { minimum: 0 }),
  extensionStart: S.number('přesah madla na začátku (mm; z typu jen na konci na rameni)', { minimum: 0 }),
  extensionEnd: S.number('přesah madla na konci (mm)', { minimum: 0 }),
  end: S.enumOf(['straight', 'down'], 'zakončení madla rovně / ohyb dolů'),
};

export const railingTypeOf = (m: Model, id: Id): RailingType =>
  m.railingTypes?.[id] ?? fail('not-found', `Typ zábradlí ${id} neexistuje`);

const defined = <T extends object>(o: T | undefined): Partial<T> =>
  Object.fromEntries(Object.entries(o ?? {}).filter(([, v]) => v !== undefined)) as Partial<T>;

function apply(m: Model, t: RailingType, p: TypeFields): RailingType {
  const out: RailingType = {
    ...t,
    name: p.name?.trim() || t.name,
    mark: p.mark?.trim() || t.mark,
    topRail: { ...t.topRail, ...defined(p.topRail) },
    posts: { ...t.posts, ...defined(p.posts) },
    infill: { ...t.infill, ...defined(p.infill) },
    extensionStart: p.extensionStart ?? p.extension ?? t.extensionStart,
    extensionEnd: p.extensionEnd ?? p.extension ?? t.extensionEnd,
    end: p.end ?? t.end,
  };
  for (const id of [out.topRail.materialId, out.posts.materialId, out.infill.materialId])
    if (id && !m.materials[id]) fail('not-found', `Materiál ${id} neexistuje`);
  return out;
}

export const railingTypeCreate = defineCommand<TypeFields & { from?: string }>({
  name: 'railingType.create',
  label: 'Nový typ zábradlí',
  description:
    'Vytvoří typ zábradlí jako kopii typu z knihovny from (' +
    RAILING_TYPE_LIBRARY.map((t) => `${t.key} = ${t.name}`).join(', ') +
    '; výchozí ocel-pruty) s úpravami madla, sloupků, výplně a přesahu. Vrací id typu.',
  group: GROUP,
  params: S.object(
    {
      from: S.enumOf(
        RAILING_TYPE_LIBRARY.map((t) => t.key),
        'vzor z knihovny',
      ),
      ...FIELDS,
    },
    [],
  ),
  run(model, p, ctx) {
    const base = ensureRailingTypes(model, ctx.newId, p.from);
    const { source: _s, ...src } = railingTypeOf(base.model, base.typeId);
    const t = apply(base.model, { ...src, id: ctx.newId(), mark: nextRailingMark(base.model) }, p);
    return { model: putRailingType(base.model, t), created: [t.id] };
  },
});

export const railingTypeUpdate = defineCommand<TypeFields & { typeId: Id }>({
  name: 'railingType.update',
  label: 'Upravit typ zábradlí',
  description:
    'Změní typ zábradlí typeId (madlo, sloupky, výplň, přesah); všechna zábradlí typu se překreslí.',
  group: GROUP,
  params: S.object({ typeId: S.id, ...FIELDS }, ['typeId']),
  run(model, p) {
    const { typeId, ...rest } = p;
    return { model: putRailingType(model, apply(model, railingTypeOf(model, typeId), rest)) };
  },
});

export const railingTypeDuplicate = defineCommand<{ typeId: Id; name?: string }>({
  name: 'railingType.duplicate',
  label: 'Duplikovat typ zábradlí',
  description: 'Zkopíruje typ zábradlí (nový název a další volná značka); vrací id kopie.',
  group: GROUP,
  params: S.object({ typeId: S.id, name: { type: 'string', description: 'název kopie' } }, ['typeId']),
  run(model, p, ctx) {
    const { source: _s, ...rest } = railingTypeOf(model, p.typeId);
    const t: RailingType = {
      ...rest,
      id: ctx.newId(),
      name: p.name ?? `${rest.name} (kopie)`,
      mark: nextRailingMark(model),
    };
    return { model: putRailingType(model, t), created: [t.id] };
  },
});

export const railingTypeDelete = defineCommand<{ typeId: Id }>({
  name: 'railingType.delete',
  label: 'Smazat typ zábradlí',
  description: 'Smaže nepoužitý typ zábradlí (typ se zábradlími smazat nejde).',
  group: GROUP,
  params: S.object({ typeId: S.id }, ['typeId']),
  run(model, p) {
    railingTypeOf(model, p.typeId);
    const used = railingTypeUsage(model, p.typeId);
    if (used > 0) fail('invalid', `Typ používá ${used} zábradlí`);
    const railingTypes = Object.fromEntries(
      Object.entries(model.railingTypes).filter(([id]) => id !== p.typeId),
    );
    return { model: { ...model, railingTypes } };
  },
});

type RuleFields = Partial<Omit<RailingRules, 'id' | 'key'>> & { rulesId: Id };
const RULE_NUMBERS = [
  'requiredFrom',
  'heightLow',
  'depthLow',
  'height',
  'depthHigh',
  'heightHigh',
  'gapMax',
  'extensionMin',
];

export const railingRulesUpdate = defineCommand<RuleFields>({
  name: 'railingRules.update',
  label: 'Upravit pravidla zábradlí',
  description:
    'Opraví sadu pravidel ČSN 74 3305 rulesId (po ověření v textu normy): zábradlí nutné od volné hloubky ' +
    'requiredFrom, výška heightLow do depthLow, height do depthHigh, heightHigh nad ní, gapMax (koule), ' +
    'nonClimbable (nelezitelná výplň), extensionMin (přesah madla), name, source, verified.',
  group: GROUP,
  params: S.object(
    {
      rulesId: S.id,
      name: { type: 'string', description: 'název sady' },
      source: { type: 'string', description: 'zdroj (norma, článek)' },
      verified: { type: 'boolean', description: 'ověřeno v textu normy' },
      nonClimbable: { type: 'boolean', description: 'výplň nesmí být lezitelná (děti)' },
      ...Object.fromEntries(RULE_NUMBERS.map((k) => [k, S.number(k, { minimum: 0 })])),
    },
    ['rulesId'],
  ),
  run(model, p) {
    const { rulesId, ...rest } = p;
    const r = model.railingRules?.[rulesId] ?? fail('not-found', `Sada pravidel ${rulesId} neexistuje`);
    return {
      model: { ...model, railingRules: { ...model.railingRules, [r.id]: { ...r, ...defined(rest) } } },
    };
  },
});

export const RAILING_TYPE_COMMANDS = [
  railingTypeCreate,
  railingTypeUpdate,
  railingTypeDuplicate,
  railingTypeDelete,
  railingRulesUpdate,
] as const;
