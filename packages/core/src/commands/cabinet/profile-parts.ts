// Profilové dílce skříně (atyp A3b, navrh-atyp-nabytek-2 kap. 5 A3 bod 4, STAV-nabytek-atyp A3b Rozhodl Code
// 6–8): lišta z profilu knihovny po dráze (body v lokální soustavě skříně) nebo kolem skříně po stranách
// (levý bok, čelo, pravý bok) ve výšce z; v rozích pokos. Přidat, upravit, smazat – každé jeden krok Zpět.
import { nextProfilePartId, type CabinetProfilePart } from '../../cabinet/profile-part.ts';
import { partSegments } from '../../cabinet/profile-part-solids.ts';
import { rebuildTable } from '../../cabinet/table-build.ts';
import { BOARD_ROLES, type BoardRole, type Cabinet } from '../../cabinet/types.ts';
import type { Model } from '../../model/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { cabinetOf, checkMaterial, GROUP, putCabinet } from './shared.ts';
import { withoutTablePart } from './table-legs.ts';
import { pickProfile, TEMPLATE_PARAM } from './profile-pick.ts';
import {
  PATH_FIELDS,
  pathFromBlock,
  pathOf,
  partIn,
  putPart,
  withPath,
  type PathIn,
} from './profile-path.ts';

const FIELDS: Record<string, JsonSchema> = {
  profileId: { ...S.id, description: 'profil z profile.list (šablona sokl-tvarovany)' },
  ...PATH_FIELDS,
  template: TEMPLATE_PARAM,
  name: { type: 'string', description: 'název (výchozí „lišta“)' },
  role: S.enumOf(BOARD_ROLES, 'role pro materiál a dekor (výchozí plinth = sokl)'),
  roll: S.number('natočení profilu kolem dráhy (°), výchozí 0'),
  materialId: { oneOf: [S.id, { type: 'null' }], description: 'jiný materiál, null = podle role' },
};

interface PartIn extends PathIn {
  profileId?: string;
  template?: string;
  name?: string;
  role?: BoardRole;
  roll?: number;
  materialId?: string | null;
}

/** Profilový dílec s kontrolou profilu, materiálu a dráhy. */
export function checked(m: Model, part: CabinetProfilePart): CabinetProfilePart {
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
    'Na dráhu se klade bodem vložení profilu (origin z profile.list; vlastní obrys = jeho počátek 0,0, ' +
    'změna profile.update › insert). ' +
    'Po oblouku a křivce plynule, kusy jen v ostrých lomech. Výpis: každý kus řádek s rozvinutou délkou ' +
    'na dlouhé straně, pokosy, po křivce „tvar dle výkresu“. Vrátí id dílce (p1…).',
  group: GROUP,
  params: S.object({ cabinetId: S.id, ...FIELDS }, ['cabinetId']),
  examples: [{ cabinetId: 'cab1', template: 'sokl-tvarovany', sides: ['left', 'front', 'right'], z: 0 }],
  run(model0, p, ctx) {
    const c = cabinetOf(model0, p.cabinetId);
    const { model, id: profileId } = pickProfile(model0, p, ctx);
    const path = pathOf(model, c, p) ?? fail('invalid', 'Zadej path, blockId, nebo sides');
    const part = checked(model, {
      id: nextProfilePartId(c),
      name: p.name?.trim() || 'lišta',
      role: p.role ?? 'plinth',
      profileId,
      ...path,
      ...(p.roll && { roll: p.roll }),
      ...(p.materialId && { materialId: p.materialId }),
    });
    return {
      model: putCabinet(model, withParts(c, [...(c.profileParts ?? []), part])),
      created: [part.id],
    };
  },
});

const partOf = partIn;

export const cabinetSetProfilePart = defineCommand<
  PartIn & { cabinetId: string; partId: string; locked?: boolean }
>({
  name: 'cabinet.setProfilePart',
  label: 'Upravit profilový dílec',
  description:
    'Změní profil, dráhu (path + arcs / blockId / sides + z; jen plane = výchozí dráha v nové rovině), název, ' +
    'roli, natočení nebo materiál profilového dílce. Noha nebo lub stolu se úpravou zamkne (přestavba stolu ' +
    'ho nepřepíše); locked: false zámek zruší a dílec postaví podle stolu.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      partId: { type: 'string' },
      ...FIELDS,
      locked: { type: 'boolean', description: 'zámek vygenerovaného dílce stolu (výchozí true při úpravě)' },
    },
    ['cabinetId', 'partId'],
  ),
  run(model0, p, ctx) {
    const c = cabinetOf(model0, p.cabinetId);
    const old = partOf(c, p.partId);
    const given = p.profileId || p.template ? pickProfile(model0, p, ctx) : null;
    const model = given?.model ?? model0;
    const { materialId: _m, ...keep } = old;
    const mat = p.materialId === undefined ? old.materialId : p.materialId;
    const path = pathOf(model, c, p, old);
    const part = checked(model, {
      ...(path ? withPath(keep, path) : keep),
      ...(given && { profileId: given.id }),
      ...(p.name?.trim() && { name: p.name.trim() }),
      ...(p.role && { role: p.role }),
      ...(p.roll !== undefined && { roll: p.roll }),
      ...(mat && { materialId: mat }),
    });
    const { locked: _l, ...open } = part;
    const lock = p.locked ?? true;
    const done = old.gen ? (lock ? { ...open, locked: true } : open) : part;
    const list = (c.profileParts ?? []).map((x) => (x.id === old.id ? done : x));
    const next = withParts(c, list);
    // Odemčená noha nebo lub se hned postaví podle parametrů stolu (jinak by se vrátila až při další změně).
    const back = p.locked === false && old.gen && c.table;
    return { model: putCabinet(model, back ? rebuildTable(model, next, back) : next) };
  },
});

export const cabinetDeleteProfilePart = defineCommand<{ cabinetId: string; partId: string }>({
  name: 'cabinet.deleteProfilePart',
  label: 'Smazat profilový dílec',
  description: 'Smaže profilový dílec skříně (lištu z profilu) nebo nohu, lub a sloup stolu.',
  group: GROUP,
  params: S.object({ cabinetId: S.id, partId: { type: 'string' } }, ['cabinetId', 'partId']),
  run(model, p) {
    const c = cabinetOf(model, p.cabinetId);
    const old = partOf(c, p.partId);
    // Smazaná noha nebo lub stolu (A4) při přestavbě znovu nevznikne, sousední se upraví.
    if (c.table && old.gen) return { model: putCabinet(model, withoutTablePart(model, c, old)) };
    const gone = old.gen ? { ...c, removed: [...(c.removed ?? []), old.gen] } : c;
    const list = (c.profileParts ?? []).filter((x) => x.id !== old.id);
    return { model: putCabinet(model, withParts(gone, list)) };
  },
});

export const cabinetApplyProfilePath = defineCommand<{ cabinetId: string; partId: string }>({
  name: 'cabinet.applyProfilePath',
  label: 'Použít dráhu lišty',
  description:
    'Uloží dráhu profilového dílce z kresby jeho bloku (Editor 2D: jeden navazující tah čar, oblouků, křivek; ' +
    'otevřený nebo uzavřený). Chyba vrátí hlášku s místem a lišta se nezmění. Hotovo v okně to spustí samo.',
  group: GROUP,
  params: S.object({ cabinetId: S.id, partId: { type: 'string' } }, ['cabinetId', 'partId']),
  run(model, p) {
    const c = cabinetOf(model, p.cabinetId);
    const old = partIn(c, p.partId);
    return { model: putCabinet(model, putPart(c, checked(model, withPath(old, pathFromBlock(model, old))))) };
  },
});
