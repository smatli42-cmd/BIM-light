// Dotaz profilů (ED5, převzato z A3a): knihovna profilů projektu a šablony; s profileId navíc uložený obrys,
// bod vložení, blok kresby a živá kontrola obrysu z kresby (check: ok / chyby s místem, pending = kresba se
// liší od uloženého obrysu, je třeba profile.apply) – vše, co AI potřebuje k úpravě.
import { S } from '../commands/schema.ts';
import type { Model } from '../model/types.ts';
import { profileCheck } from '../profile/block.ts';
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

function row(m: Model, p: ProfileDef) {
  return {
    id: p.id,
    name: p.name,
    kind: p.shape.kind,
    ...(p.shape.kind === 'param' && { form: p.shape.form, dims: p.shape.dims }),
    ...(p.shape.kind === 'drawn' && { blockId: p.shape.blockId }),
    label: profileShapeLabel(p),
    ...profileSize(p),
    area: Math.round(profileFaceArea(p)),
    usedBy: profileUsers(m, p.id),
  };
}

function detail(m: Model, p: ProfileDef) {
  const contour = profileContour(p);
  const r = profileCheck(m, p);
  const check = r && {
    ok: r.ok,
    ...(r.ok ? { pending: JSON.stringify(r.contour) !== JSON.stringify(contour) } : { issues: r.issues }),
  };
  return { ...row(m, p), contour, origin: profileOrigin(p), ...(check && { check }) };
}

export const profileList = defineQuery<{ profileId?: string }, unknown>({
  name: 'profile.list',
  label: 'Profily',
  description:
    'Knihovna profilů projektu (id, název, param / drawn, blockId kresby v Editoru 2D, obalový rozměr width × ' +
    'height mm, plocha mm², usedBy = skříně s tyčí z profilu) a šablony (key, název). S profileId navíc uložený ' +
    'obrys (contour: body, vyboulení, otvory), bod vložení origin a check = kontrola obrysu z kresby bloku (ok, ' +
    'issues s místem at, pending = kresba se liší od uloženého obrysu → profile.apply). Kresbu a kóty bloku ' +
    'ukáže block.get. Zápis: profile.create / update / apply…, šatní tyč cabinet.setRails › profileId.',
  group: 'Profily',
  params: S.object({ profileId: { type: 'string' } }, []),
  run(m, p) {
    const profiles = Object.values(m.profiles).map((x) => row(m, x));
    const templates = PROFILE_TEMPLATES.map((t) => ({ key: t.key, name: t.name }));
    const forms = PROFILE_FORMS.map((f) => ({ form: f, dims: PROFILE_FORM_DIMS[f] }));
    const one = p.profileId ? m.profiles[p.profileId] : undefined;
    return { profiles, templates, forms, ...(one && { profile: detail(m, one) }) };
  },
});
