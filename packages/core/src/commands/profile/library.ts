// Profily jako knihovna projektu (atyp A3a, navrh-atyp-nabytek-2 3.2, Rozhodl Code 4): nový profil ze šablony,
// z parametrů nebo z obrysu, úprava (název, rozměry parametrického, obrys, bod vložení), kopie, převod
// parametrického na kreslený a smazání (používaný profil smazat nejde). Každý příkaz = jeden krok Zpět.
import { uniqueName } from '../../model/unique-name.ts';
import type { Model } from '../../model/types.ts';
import { PROFILE_FORM_DIMS, PROFILE_FORMS } from '../../profile/param.ts';
import { shapeContour } from '../../profile/profile.ts';
import { profileUsers } from '../../profile/rail.ts';
import { EMPTY_CONTOUR, normalizeContour } from '../../profile/rings.ts';
import { PROFILE_TEMPLATES, profileTemplate, templateRef } from '../../profile/templates.ts';
import type { ProfileDef, ProfileForm, ProfileShape } from '../../profile/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { CONTOUR, contourIn, GROUP, profileOf, putProfile, type ContourIn } from './shared.ts';

const freeName = (m: Model, name: string) =>
  uniqueName(
    Object.values(m.profiles).map((p) => p.name),
    name,
  );

const DIMS = {
  type: 'object',
  description:
    'rozměry parametrického tvaru (mm): b šířka, h výška, d průměr, t stěna, tw stojina, tf pásnice',
} as const;

/** Rozměry tvaru: jen klíče, které tvar má, kladné. */
function dimsOf(form: ProfileForm, dims: Readonly<Record<string, number>>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const k of PROFILE_FORM_DIMS[form]) {
    const v = dims[k];
    if (v === undefined) fail('invalid', `Tvaru ${form} chybí rozměr ${k}`);
    if (!(v > 0) || v > 5000) fail('invalid', `Rozměr ${k} musí být 0–5000 mm`);
    out[k] = v;
  }
  return out;
}

interface CreateIn {
  name?: string;
  template?: string;
  form?: ProfileForm;
  dims?: Record<string, number>;
  contour?: ContourIn;
}

function createShape(p: CreateIn): { shape: ProfileShape; name: string } {
  const t = p.template
    ? (profileTemplate(p.template) ?? fail('not-found', `Šablona ${p.template} není`))
    : null;
  if (t) return { shape: t.shape, name: t.name };
  if (p.form)
    return { shape: { kind: 'param', form: p.form, dims: dimsOf(p.form, p.dims ?? {}) }, name: 'Profil' };
  const contour = p.contour ? normalizeContour(contourIn(p.contour)) : EMPTY_CONTOUR;
  return { shape: { kind: 'drawn', contour }, name: 'Profil' };
}

export const profileCreate = defineCommand<CreateIn>({
  name: 'profile.create',
  label: 'Nový profil',
  description:
    'Nový profil (průřez) v knihovně projektu: template = šablona (' +
    PROFILE_TEMPLATES.map((t) => t.key).join(', ') +
    '), nebo form + dims = parametrický tvar (' +
    PROFILE_FORMS.join(', ') +
    '), nebo contour = kreslený obrys (body mm, x doprava, y nahoru; holes = otvory); nic = prázdný kreslený ' +
    'profil k nakreslení v editoru. Vrátí id. Profil použije šatní tyč (cabinet.setRails › profileId).',
  group: GROUP,
  params: S.object(
    {
      name: { type: 'string' },
      template: S.enumOf(
        PROFILE_TEMPLATES.map((t) => t.key),
        'šablona profilu',
      ),
      form: S.enumOf(PROFILE_FORMS, 'parametrický tvar'),
      dims: DIMS,
      contour: CONTOUR,
    },
    [],
  ),
  examples: [
    { template: 'vlys-70x20', name: 'Vlys 60' },
    { form: 'rhs', dims: { b: 40, h: 20, t: 2 }, name: 'Jekl 40 × 20' },
  ],
  run(model, p, ctx) {
    const { shape, name } = createShape(p);
    const prof: ProfileDef = {
      id: ctx.newId(),
      name: freeName(model, p.name?.trim() || name),
      shape,
      ...(p.template && { source: templateRef(p.template) }),
    };
    return { model: putProfile(model, prof), created: [prof.id] };
  },
});

export const profileUpdate = defineCommand<{
  profileId: string;
  name?: string;
  dims?: Record<string, number>;
  contour?: ContourIn;
  origin?: { x: number; y: number } | null;
}>({
  name: 'profile.update',
  label: 'Upravit profil',
  description:
    'Změní název, rozměry parametrického profilu (dims), obrys kresleného (contour, celý obrys s otvory) nebo bod ' +
    'vložení origin (osa tažení; null = střed obalového obdélníku). Šatní tyče z profilu dostanou nový rozměr.',
  group: GROUP,
  params: S.object(
    {
      profileId: S.id,
      name: { type: 'string' },
      dims: DIMS,
      contour: CONTOUR,
      origin: { oneOf: [S.point, { type: 'null' }], description: 'bod vložení (mm průřezu)' },
    },
    ['profileId'],
  ),
  run(model, p) {
    const old = profileOf(model, p.profileId);
    const name = p.name === undefined ? old.name : p.name.trim();
    if (!name) fail('invalid', 'Název profilu nesmí být prázdný');
    let shape = old.shape;
    if (p.dims) {
      if (shape.kind !== 'param')
        fail('invalid', 'Rozměry dims má jen parametrický profil; kreslený mění kóty');
      shape = { ...shape, dims: dimsOf(shape.form, { ...shape.dims, ...p.dims }) };
    }
    if (p.contour) {
      if (shape.kind !== 'drawn') fail('invalid', 'Obrys má jen kreslený profil (profile.toDrawn)');
      shape = { kind: 'drawn', contour: normalizeContour(contourIn(p.contour)) };
    }
    // Nový celý obrys: řídicí kóty k původním vrcholům odpadnou (pořadí bodů už neplatí).
    const { origin: _o, dims: _d, ...rest } = old;
    const dims = p.contour ? undefined : old.dims;
    const origin = p.origin === undefined ? old.origin : p.origin;
    const next = { ...rest, name, shape, ...(origin && { origin }), ...(dims?.length && { dims }) };
    return { model: putProfile(model, next) };
  },
});

export const profileDuplicate = defineCommand<{ profileId: string; name?: string }>({
  name: 'profile.duplicate',
  label: 'Kopie profilu',
  description: 'Zkopíruje profil (tvar, kóty, bod vložení) pod novým jménem. Vrátí id kopie.',
  group: GROUP,
  params: S.object({ profileId: S.id, name: { type: 'string' } }, ['profileId']),
  run(model, p, ctx) {
    const old = profileOf(model, p.profileId);
    const copy: ProfileDef = { ...old, id: ctx.newId(), name: freeName(model, p.name?.trim() || old.name) };
    return { model: putProfile(model, copy), created: [copy.id] };
  },
});

export const profileToDrawn = defineCommand<{ profileId: string }>({
  name: 'profile.toDrawn',
  label: 'Převést na kreslený',
  description:
    'Převede parametrický profil na kreslený obrys (stejný tvar), aby šel upravit v editoru: body, otvory, kóty.',
  group: GROUP,
  params: S.object({ profileId: S.id }, ['profileId']),
  run(model, p) {
    const old = profileOf(model, p.profileId);
    if (old.shape.kind === 'drawn') return { model };
    const contour = normalizeContour(shapeContour(old.shape));
    return { model: putProfile(model, { ...old, shape: { kind: 'drawn', contour } }) };
  },
});

export const profileDelete = defineCommand<{ profileId: string }>({
  name: 'profile.delete',
  label: 'Smazat profil',
  description:
    'Smaže profil z knihovny projektu. Profil použitý u šatní tyče smazat nejde (nejdřív jiný profil).',
  group: GROUP,
  params: S.object({ profileId: S.id }, ['profileId']),
  run(model, p) {
    const old = profileOf(model, p.profileId);
    const users = profileUsers(model, old.id);
    if (users.length)
      fail(
        'invalid',
        `Profil „${old.name}“ používá šatní tyč (skříně a typy skříní: ${users.length}) – nejde smazat`,
      );
    const { [old.id]: _gone, ...profiles } = model.profiles;
    return { model: { ...model, profiles } };
  },
});

export const PROFILE_LIBRARY_COMMANDS = [
  profileCreate,
  profileUpdate,
  profileDuplicate,
  profileToDrawn,
  profileDelete,
] as const;
