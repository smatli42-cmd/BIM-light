// Dotazy profilů (atyp A3a, navrh-atyp-nabytek-2 3.2): knihovna profilů projektu a šablony; s profileId navíc
// obrys (body a vyboulení po kruzích), řídicí kóty s hodnotou a bod vložení – vše, co AI potřebuje k úpravě.
import { S } from '../commands/schema.ts';
import { profileDimValue } from '../profile/dims.ts';
import { PROFILE_FORM_DIMS, PROFILE_FORMS } from '../profile/param.ts';
import {
  profileContour,
  profileFaceArea,
  profileOrigin,
  profileShapeLabel,
  profileSize,
} from '../profile/profile.ts';
import { profileUsers } from '../profile/rail.ts';
import { PROFILE_TEMPLATES } from '../profile/templates.ts';
import type { ProfileDef } from '../profile/types.ts';
import { defineQuery } from './types.ts';

function row(m: Parameters<typeof profileUsers>[0], p: ProfileDef) {
  return {
    id: p.id,
    name: p.name,
    kind: p.shape.kind,
    ...(p.shape.kind === 'param' && { form: p.shape.form, dims: p.shape.dims }),
    label: profileShapeLabel(p),
    ...profileSize(p),
    area: Math.round(profileFaceArea(p)),
    usedBy: profileUsers(m, p.id),
  };
}

export const profileList = defineQuery<{ profileId?: string }, unknown>({
  name: 'profile.list',
  label: 'Profily',
  description:
    'Knihovna profilů projektu (id, název, parametrický / kreslený, obalový rozměr width × height mm, plocha mm², ' +
    'usedBy = skříně s tyčí z profilu) a šablony (key, název). S profileId navíc obrys (contour: body, vyboulení, ' +
    'otvory; vrcholy kót = ring / index), řídicí kóty (dims: id, a, b, dir, value) a bod vložení origin. ' +
    'Zápis: profile.create / update / addRing / setDimValue…, šatní tyč cabinet.setRails › profileId.',
  group: 'Profily',
  params: S.object({ profileId: { type: 'string' } }, []),
  run(m, p) {
    const profiles = Object.values(m.profiles).map((x) => row(m, x));
    const templates = PROFILE_TEMPLATES.map((t) => ({ key: t.key, name: t.name }));
    const forms = PROFILE_FORMS.map((f) => ({ form: f, dims: PROFILE_FORM_DIMS[f] }));
    const one = p.profileId ? m.profiles[p.profileId] : undefined;
    if (!one) return { profiles, templates, forms };
    const contour = profileContour(one);
    const dims = (one.dims ?? []).map((d) => ({ ...d, value: profileDimValue(contour, d) }));
    return {
      profiles,
      templates,
      forms,
      profile: { ...row(m, one), contour, dims, origin: profileOrigin(one) },
    };
  },
});
