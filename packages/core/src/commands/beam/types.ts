// Příkazy: typy trámů (S4a, editor typů → záložka Trámy). Typ = průřez šířka × výška + materiál; změna
// typu se projeví u všech trámů typu. Smazat jde jen nepoužitý typ.
import { beamTypeUsage } from '../../beam/queries.ts';
import type { BeamType } from '../../beam/types.ts';
import { omitIds } from '../../model/update.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { beamTypeOf, checkSection } from './shared.ts';
import { checkProfile, PROFILE_SCHEMA } from './profile.ts';
import { RECT_PROFILE, type BeamProfile } from '../../beam/profile.ts';

const putType = (m: Model, t: BeamType): Model => ({ ...m, beamTypes: { ...m.beamTypes, [t.id]: t } });

function checkMaterial(m: Model, id: string): string {
  return m.materials[id] ? id : fail('not-found', `Materiál ${id} neexistuje`);
}

/** Další volná značka T1, T2… */
function nextMark(m: Model): string {
  const used = new Set(Object.values(m.beamTypes).map((t) => t.mark));
  let i = 1;
  while (used.has(`T${i}`)) i++;
  return `T${i}`;
}

const FIELDS = {
  name: { type: 'string' as const, description: 'název typu' },
  mark: { type: 'string' as const, description: 'značka typu (např. T3)' },
  width: S.number('šířka průřezu (mm)'),
  height: S.number('výška průřezu (mm)'),
  materialId: S.id,
  profile: PROFILE_SCHEMA,
};

export const beamTypeCreate = defineCommand<{
  width: number;
  height: number;
  materialId?: string;
  name?: string;
  mark?: string;
  profile?: BeamProfile;
}>({
  name: 'beamType.create',
  label: 'Nový typ trámu',
  description:
    'Vytvoří typ trámu: průřez width × height (mm), materiál (bez něj dřevo C24 z knihovny, jinak první ' +
    'dřevo projektu), název (výchozí „š/v“ + materiál) a značka (výchozí další volná T1, T2…). profile = tvar ' +
    'průřezu: rect (plný obdélník, výchozí), rhs + t (jekl), ipe + tw, tf (I profil), u + tw, tf, l + t (úhelník).',
  group: 'Krov',
  params: S.object(FIELDS, ['width', 'height']),
  run(model, p, ctx) {
    const wood =
      model.materials['mat-timber-c24']?.id ??
      Object.values(model.materials).find((x) => x.category === 'Dřevo')?.id;
    const materialId = checkMaterial(model, p.materialId ?? wood ?? fail('invalid', 'Zadej materiál'));
    const width = checkSection(p.width, 'Šířka');
    const height = checkSection(p.height, 'Výška');
    const t: BeamType = {
      id: ctx.newId(),
      name: p.name?.trim() || `${width}/${height}`,
      mark: p.mark?.trim() || nextMark(model),
      width,
      height,
      profile: checkProfile(p.profile ?? RECT_PROFILE, width, height),
      materialId,
    };
    return { model: putType(model, t), created: [t.id] };
  },
});

export const beamTypeUpdate = defineCommand<{
  typeId: string;
  name?: string;
  mark?: string;
  width?: number;
  height?: number;
  materialId?: string;
  profile?: BeamProfile;
}>({
  name: 'beamType.update',
  label: 'Upravit typ trámu',
  description:
    'Změní typ trámu (název, značku, šířku a výšku průřezu v mm, materiál); projeví se u všech trámů typu.',
  group: 'Krov',
  params: S.object({ typeId: S.id, ...FIELDS }, ['typeId']),
  run(model, p) {
    const t = beamTypeOf(model, p.typeId);
    const next: BeamType = {
      ...t,
      ...(p.name !== undefined && { name: p.name.trim() || t.name }),
      ...(p.mark !== undefined && { mark: p.mark.trim() }),
      ...(p.width !== undefined && { width: checkSection(p.width, 'Šířka') }),
      ...(p.height !== undefined && { height: checkSection(p.height, 'Výška') }),
      ...(p.materialId !== undefined && { materialId: checkMaterial(model, p.materialId) }),
    };
    const profile = checkProfile(p.profile ?? next.profile, next.width, next.height);
    return { model: putType(model, { ...next, profile }) };
  },
});

export const beamTypeDuplicate = defineCommand<{ typeId: string; name?: string }>({
  name: 'beamType.duplicate',
  label: 'Duplikovat typ trámu',
  description: 'Zkopíruje typ trámu (nový název a další volná značka); vrací id kopie.',
  group: 'Krov',
  params: S.object({ typeId: S.id, name: { type: 'string', description: 'název kopie' } }, ['typeId']),
  run(model, p, ctx) {
    const t = beamTypeOf(model, p.typeId);
    const { source: _s, ...rest } = t;
    const copy: BeamType = {
      ...rest,
      id: ctx.newId(),
      name: p.name ?? `${t.name} (kopie)`,
      mark: nextMark(model),
    };
    return { model: putType(model, copy), created: [copy.id] };
  },
});

export const beamTypeDelete = defineCommand<{ typeId: string }>({
  name: 'beamType.delete',
  label: 'Smazat typ trámu',
  description: 'Smaže typ trámu, který žádný trám ani sloupek schodiště nepoužívá.',
  group: 'Krov',
  params: S.object({ typeId: S.id }, ['typeId']),
  run(model, p) {
    beamTypeOf(model, p.typeId);
    const n = beamTypeUsage(model, p.typeId);
    if (n) fail('invalid', `Typ používá ${n} trámů nebo sloupků schodiště – nejdřív jim změň typ`);
    return { model: { ...model, beamTypes: omitIds(model.beamTypes, [p.typeId]) } };
  },
});
