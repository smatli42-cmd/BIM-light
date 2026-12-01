// Příkazy: typy vikýřů (etapa 1 návrhu vikýře, základ 21; editor typů → záložka Vikýře). Typ = tvar
// a skladby dílů (typ stěny čela, bočnic, střechy vikýře; střecha bez typu = jako hlavní střecha). Změna
// typu přestaví všechny vikýře typu. Smazat jde jen nepoužitý typ.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { omitIds } from '../../model/update.ts';
import { dormerTypeUsage, nextDormerMark, putDormerType } from '../../dormer/dormer-type.ts';
import { generateDormer } from '../../dormer/generate.ts';
import { DORMER_KINDS, type DormerKind, type DormerType } from '../../dormer/types.ts';
import type { IdGenerator } from '../../ids/index.ts';
import { dormerWallType } from '../../dormer/wall-type.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

const GROUP = 'Střecha';

export const dormerTypeOf = (m: Model, id: Id): DormerType =>
  m.dormerTypes?.[id] ?? fail('not-found', `Typ vikýře ${id} neexistuje`);

interface TypeFields {
  name?: string;
  mark?: string;
  kind?: DormerKind;
  frontWallTypeId?: Id;
  cheekWallTypeId?: Id;
  roofTypeId?: Id | null;
}

const FIELDS = {
  name: { type: 'string' as const, description: 'název typu' },
  mark: { type: 'string' as const, description: 'značka typu (např. V2)' },
  kind: S.enumOf(DORMER_KINDS, 'tvar vikýře: shed = pultový (sedlový a valbový přibudou)'),
  frontWallTypeId: { ...S.id, description: 'typ stěny (skladba) čela' },
  cheekWallTypeId: { ...S.id, description: 'typ stěny (skladba) bočnic' },
  roofTypeId: {
    oneOf: [S.id, { type: 'null' as const }],
    description: 'typ (skladba) střechy vikýře; null = stejná skladba jako hlavní střecha',
  },
};

/** Hodnoty typu zkontrolované proti projektu. */
function checked(m: Model, t: DormerType): DormerType {
  if (!DORMER_KINDS.includes(t.kind)) fail('invalid', `Tvar ${t.kind} zatím není (jen pultový)`);
  for (const id of [t.frontWallTypeId, t.cheekWallTypeId])
    if (!m.wallTypes[id]) fail('not-found', `Typ stěny ${id} neexistuje`);
  if (t.roofTypeId !== null && !m.roofTypes[t.roofTypeId])
    fail('not-found', `Typ střechy ${t.roofTypeId} neexistuje`);
  return { ...t, name: t.name.trim() || 'Vikýř' };
}

/** Přepočítá vikýře typu (díly dostanou nové skladby). */
function rebuild(m: Model, typeId: Id, newId: IdGenerator): Model {
  let out = m;
  for (const d of Object.values(m.dormers ?? {}))
    if (d.settings.typeId === typeId) out = generateDormer(out, d, newId);
  return out;
}

/** Zadané hodnoty (prázdný název a značka se nepřepisují). */
const defined = (p: TypeFields): Partial<DormerType> =>
  Object.fromEntries(
    Object.entries(p).filter(([k, v]) => v !== undefined && !((k === 'name' || k === 'mark') && v === '')),
  ) as Partial<DormerType>;

export const dormerTypeCreate = defineCommand<TypeFields>({
  name: 'dormerType.create',
  label: 'Nový typ vikýře',
  description:
    'Vytvoří typ vikýře: tvar (pultový), typ stěny čela a bočnic, typ střechy vikýře (null = jako hlavní ' +
    'střecha), název a značka (výchozí další volná V1, V2…). Chybějící typ stěn = výchozí rámová stěna vikýře ' +
    '260 (omítka, EPS, OSB, KVH s minerální vatou, parozábrana, sádrokarton; zkopíruje se do projektu), ' +
    'chybějící střecha = jako hlavní střecha. Vrací id typu.',
  group: GROUP,
  params: S.object(FIELDS, []),
  run(model, p, ctx) {
    const own = p.frontWallTypeId && p.cheekWallTypeId;
    const base = own ? { model, typeId: p.frontWallTypeId ?? '' } : dormerWallType(model, ctx.newId);
    const t = checked(base.model, {
      id: ctx.newId(),
      kind: 'shed',
      frontWallTypeId: base.typeId,
      cheekWallTypeId: base.typeId,
      roofTypeId: null,
      ...defined({ ...p, name: '', mark: '' }),
      name: p.name ?? 'Nový typ vikýře',
      mark: p.mark?.trim() || nextDormerMark(base.model),
    });
    return { model: putDormerType(base.model, t), created: [t.id] };
  },
});

export const dormerTypeUpdate = defineCommand<TypeFields & { typeId: Id }>({
  name: 'dormerType.update',
  label: 'Upravit typ vikýře',
  description:
    'Změní typ vikýře typeId (název, značku, tvar, typ stěny čela a bočnic, typ střechy vikýře – null = jako ' +
    'hlavní střecha); přestaví všechny vikýře typu (zamčené díly se nemění).',
  group: GROUP,
  params: S.object({ typeId: S.id, ...FIELDS }, ['typeId']),
  run(model, p, ctx) {
    const { typeId, ...rest } = p;
    const t = checked(model, { ...dormerTypeOf(model, typeId), ...defined(rest) });
    return { model: rebuild(putDormerType(model, t), t.id, ctx.newId) };
  },
});

export const dormerTypeDuplicate = defineCommand<{ typeId: Id; name?: string }>({
  name: 'dormerType.duplicate',
  label: 'Duplikovat typ vikýře',
  description: 'Zkopíruje typ vikýře (nový název a další volná značka); vrací id kopie.',
  group: GROUP,
  params: S.object({ typeId: S.id, name: { type: 'string', description: 'název kopie' } }, ['typeId']),
  run(model, p, ctx) {
    const { source: _s, ...rest } = dormerTypeOf(model, p.typeId);
    const copy: DormerType = {
      ...rest,
      id: ctx.newId(),
      name: p.name ?? `${rest.name} (kopie)`,
      mark: nextDormerMark(model),
    };
    return { model: putDormerType(model, copy), created: [copy.id] };
  },
});

export const dormerTypeDelete = defineCommand<{ typeId: Id }>({
  name: 'dormerType.delete',
  label: 'Smazat typ vikýře',
  description: 'Smaže typ vikýře, který žádný vikýř nepoužívá.',
  group: GROUP,
  params: S.object({ typeId: S.id }, ['typeId']),
  run(model, p) {
    dormerTypeOf(model, p.typeId);
    const n = dormerTypeUsage(model, p.typeId);
    if (n) fail('invalid', `Typ používá ${n} vikýřů – nejdřív jim změň typ`);
    return { model: { ...model, dormerTypes: omitIds(model.dormerTypes, [p.typeId]) } };
  },
});

export const DORMER_TYPE_COMMANDS = [
  dormerTypeCreate,
  dormerTypeUpdate,
  dormerTypeDuplicate,
  dormerTypeDelete,
] as const;
