// Příkaz railingType.setProfile (připomínka uživatele 2026-12-02): volba profilu madla nebo sloupku z nabídky
// (kovová trubka, jekl, plochá ocel, ovál, dřevěné kulaté / hranaté; sloupek jekl, trubka, plochá ocel, dřevěný
// hranol) nastaví tvar, rozměry a materiál najednou – jako výběr profilu z knihovny v Revitu / Archicadu.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putRailingType } from '../../railing/library.ts';
import {
  POST_PROFILE_KEYS,
  POST_PROFILES,
  RAIL_PROFILE_KEYS,
  RAIL_PROFILES,
  type PostProfile,
  type RailProfile,
} from '../../railing/profiles.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { GROUP } from './shared.ts';
import { railingTypeOf } from './type.ts';

const matId = (m: Model, key: string): Id | null =>
  Object.values(m.materials).find((x) => x.source?.itemId === key)?.id ?? null;

export const railingTypeSetProfile = defineCommand<{ typeId: Id; part: 'rail' | 'post'; profile: string }>({
  name: 'railingType.setProfile',
  label: 'Profil madla / sloupku',
  description:
    'Nastaví typu zábradlí typeId profil madla (part rail: ' +
    RAIL_PROFILE_KEYS.map((k) => `${k} = ${RAIL_PROFILES[k].name}`).join(', ') +
    ') nebo sloupku (part post: ' +
    POST_PROFILE_KEYS.map((k) => `${k} = ${POST_PROFILES[k].name}`).join(', ') +
    ') i s typickými rozměry a materiálem (ocel / dřevo). Rozměry jde pak změnit railingType.update.',
  group: GROUP,
  params: S.object(
    {
      typeId: S.id,
      part: S.enumOf(['rail', 'post'], 'madlo / sloupek'),
      profile: S.enumOf([...RAIL_PROFILE_KEYS, ...POST_PROFILE_KEYS], 'profil'),
    },
    ['typeId', 'part', 'profile'],
  ),
  run(model, p) {
    const t = railingTypeOf(model, p.typeId);
    if (p.part === 'rail') {
      const info =
        RAIL_PROFILES[p.profile as RailProfile] ??
        fail('invalid-params', `Profil madla ${p.profile} neexistuje`);
      const topRail = {
        profile: p.profile as RailProfile,
        width: info.width,
        depth: info.depth,
        materialId: matId(model, info.material),
      };
      return { model: putRailingType(model, { ...t, topRail }) };
    }
    const info =
      POST_PROFILES[p.profile as PostProfile] ??
      fail('invalid-params', `Profil sloupku ${p.profile} neexistuje`);
    const posts = {
      ...t.posts,
      profile: p.profile as PostProfile,
      width: info.width,
      depth: info.depth,
      materialId: matId(model, info.material),
    };
    return { model: putRailingType(model, { ...t, posts }) };
  },
});
