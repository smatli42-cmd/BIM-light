// Profilové dílce skříně (atyp A3b, navrh-atyp-nabytek-2 kap. 5 A3 bod 4, STAV-nabytek-atyp A3b Rozhodl Code
// 6–8): lišta z profilu knihovny po dráze (body v lokální soustavě skříně) nebo kolem skříně po stranách
// (levý bok, čelo, pravý bok) ve výšce z; v rozích pokos. Přidat, upravit, smazat – každé jeden krok Zpět.
import {
  nextProfilePartId,
  PART_SIDES,
  sidesPath,
  type PartSide,
  type CabinetProfilePart,
} from '../../cabinet/profile-part.ts';
import { partSegments } from '../../cabinet/profile-part-solids.ts';
import { BOARD_ROLES, type BoardRole, type Cabinet } from '../../cabinet/types.ts';
import type { Vec3 } from '../../covering/frame.ts';
import type { Model } from '../../model/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { cabinetOf, checkMaterial, GROUP, putCabinet } from './shared.ts';
import { pickProfile, TEMPLATE_PARAM } from './profile-pick.ts';

const POINT3: JsonSchema = S.object({ x: { type: 'number' }, y: { type: 'number' }, z: { type: 'number' } }, [
  'x',
  'y',
  'z',
]);

const FIELDS: Record<string, JsonSchema> = {
  profileId: { ...S.id, description: 'profil z profile.list (šablona sokl-tvarovany)' },
  path: {
    type: 'array',
    items: POINT3,
    minItems: 2,
    description: 'dráha v lokální soustavě skříně (x po čele, y dozadu, z nahoru od spodku; mm)',
  },
  template: TEMPLATE_PARAM,
  sides: {
    type: 'array',
    items: S.enumOf(PART_SIDES, 'strana skříně'),
    description: 'místo path: kolem skříně po stranách left / front / right (navazující), profil vně',
  },
  z: S.number('výška dráhy po stranách od spodku skříně (mm), výchozí 0'),
  name: { type: 'string', description: 'název (výchozí „lišta“)' },
  role: S.enumOf(BOARD_ROLES, 'role pro materiál a dekor (výchozí plinth = sokl)'),
  roll: S.number('natočení profilu kolem dráhy (°), výchozí 0'),
  materialId: { oneOf: [S.id, { type: 'null' }], description: 'jiný materiál, null = podle role' },
};

interface PartIn {
  profileId?: string;
  template?: string;
  path?: Vec3[];
  sides?: PartSide[];
  z?: number;
  name?: string;
  role?: BoardRole;
  roll?: number;
  materialId?: string | null;
}

/** Dráha z parametrů: body, nebo strany kolem skříně. */
function pathOf(c: Cabinet, p: PartIn): Vec3[] | undefined {
  if (p.path) return p.path.map((q) => ({ x: q.x, y: q.y, z: q.z }));
  if (!p.sides) return undefined;
  return sidesPath(c, p.sides, p.z ?? 0) ?? fail('invalid', 'Strany musí navazovat (left, front, right)');
}

/** Profilový dílec s kontrolou profilu, materiálu a dráhy. */
function checked(m: Model, part: CabinetProfilePart): CabinetProfilePart {
  const prof = m.profiles[part.profileId] ?? fail('not-found', `Profil ${part.profileId} v projektu není`);
  checkMaterial(m, part.materialId);
  if (!partSegments(part, prof).length)
    fail('invalid', `Profil ${prof.name} nemá tvar nebo dráha nemá délku (nakresli obrys profilu)`);
  return part;
}

const withParts = (c: Cabinet, list: CabinetProfilePart[]): Cabinet => {
  const { profileParts: _p, ...rest } = c;
  return list.length ? { ...rest, profileParts: list } : rest;
};

export const cabinetAddProfilePart = defineCommand<PartIn & { cabinetId: string }>({
  name: 'cabinet.addProfilePart',
  label: 'Profilový dílec',
  description:
    'Lišta z profilu po dráze (A3b): path = body v lokální soustavě skříně, nebo sides = kolem skříně ' +
    '(left, front, right) ve výšce z; profil leží vpravo od směru dráhy (kolem skříně vně), v rozích pokos. ' +
    'Výpis: každý úsek řádek s délkou na dlouhé straně a pokosy. Vrátí id dílce (p1…).',
  group: GROUP,
  params: S.object({ cabinetId: S.id, ...FIELDS }, ['cabinetId']),
  examples: [{ cabinetId: 'cab1', template: 'sokl-tvarovany', sides: ['left', 'front', 'right'], z: 0 }],
  run(model0, p, ctx) {
    const c = cabinetOf(model0, p.cabinetId);
    const { model, id: profileId } = pickProfile(model0, p, ctx);
    const path = pathOf(c, p) ?? fail('invalid', 'Zadej path, nebo sides');
    const part = checked(model, {
      id: nextProfilePartId(c),
      name: p.name?.trim() || 'lišta',
      role: p.role ?? 'plinth',
      profileId,
      path,
      ...(p.roll && { roll: p.roll }),
      ...(p.materialId && { materialId: p.materialId }),
    });
    return {
      model: putCabinet(model, withParts(c, [...(c.profileParts ?? []), part])),
      created: [part.id],
    };
  },
});

const partOf = (c: Cabinet, id: string): CabinetProfilePart =>
  c.profileParts?.find((x) => x.id === id) ?? fail('not-found', `Profilový dílec ${id} ve skříni není`);

export const cabinetSetProfilePart = defineCommand<PartIn & { cabinetId: string; partId: string }>({
  name: 'cabinet.setProfilePart',
  label: 'Upravit profilový dílec',
  description:
    'Změní profil, dráhu (path / sides + z), název, roli, natočení nebo materiál profilového dílce.',
  group: GROUP,
  params: S.object({ cabinetId: S.id, partId: { type: 'string' }, ...FIELDS }, ['cabinetId', 'partId']),
  run(model0, p, ctx) {
    const c = cabinetOf(model0, p.cabinetId);
    const old = partOf(c, p.partId);
    const given = p.profileId || p.template ? pickProfile(model0, p, ctx) : null;
    const model = given?.model ?? model0;
    const { materialId: _m, ...keep } = old;
    const mat = p.materialId === undefined ? old.materialId : p.materialId;
    const part = checked(model, {
      ...keep,
      ...(given && { profileId: given.id }),
      ...(p.name?.trim() && { name: p.name.trim() }),
      ...(p.role && { role: p.role }),
      ...(p.roll !== undefined && { roll: p.roll }),
      path: pathOf(c, p) ?? old.path,
      ...(mat && { materialId: mat }),
    });
    const list = (c.profileParts ?? []).map((x) => (x.id === old.id ? part : x));
    return { model: putCabinet(model, withParts(c, list)) };
  },
});

export const cabinetDeleteProfilePart = defineCommand<{ cabinetId: string; partId: string }>({
  name: 'cabinet.deleteProfilePart',
  label: 'Smazat profilový dílec',
  description: 'Smaže profilový dílec skříně (lištu z profilu).',
  group: GROUP,
  params: S.object({ cabinetId: S.id, partId: { type: 'string' } }, ['cabinetId', 'partId']),
  run(model, p) {
    const c = cabinetOf(model, p.cabinetId);
    const old = partOf(c, p.partId);
    return {
      model: putCabinet(
        model,
        withParts(
          c,
          (c.profileParts ?? []).filter((x) => x.id !== old.id),
        ),
      ),
    };
  },
});
