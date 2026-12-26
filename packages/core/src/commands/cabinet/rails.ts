// Šatní tyče přihrádky (atyp A2, navrh-atyp-nabytek-2 3.7, Rozhodl Code 6): seznam tyčí přihrádky – pevné
// s výškou osy (od spodku skříně, nebo nad podlahou) a výsuvné pod horní deskou. Jeden krok Zpět.
import {
  BELOW_TOP,
  PULL_W,
  RAIL_H,
  RAIL_KINDS,
  nextRailId,
  railRef,
  type RailKind,
  type HangerProfile,
  type SpaceRail,
} from '../../cabinet/rails.ts';
import { railProfileOf } from '../../profile/rail.ts';
import { laidSpaces } from '../../cabinet/spaces.ts';
import type { Cabinet, CabinetSpace } from '../../cabinet/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { GridPathError, replaceAt } from '../../panel-grid/edit.ts';
import type { GridPath } from '../../panel-grid/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { pickProfile, TEMPLATE_PARAM } from './profile-pick.ts';
import { cabinetOf, GROUP } from './shared.ts';
import { change } from './spaces.ts';

interface RailIn {
  id?: string;
  kind: RailKind;
  z?: number;
  floor?: number;
  /** Profil pevné tyče z knihovny (profile.list); null = ovál 30 × 15; chybí = beze změny. */
  profileId?: string | null;
  /** Místo profileId šablona profilu (profil projektu z ní se použije, nebo založí). */
  template?: string;
}

/** Profil tyče: zadaný, nebo uložený u téže tyče (null = výchozí ovál). */
function railProfile(model: Model, t: RailIn, stored: HangerProfile | undefined): HangerProfile | undefined {
  if (t.kind !== 'fixed' || t.profileId === null) return undefined;
  if (t.profileId === undefined) return stored;
  const p = model.profiles[t.profileId] ?? fail('not-found', `Profil ${t.profileId} v projektu není`);
  const copy = railProfileOf(p);
  if (!(copy.width > 0 && copy.height > 0))
    fail('invalid', `Profil ${p.name} nemá tvar (nakresli obrys v editoru profilu)`);
  return copy;
}

/** Výsuvné tyče vedle sebe: rozteč po šířce přihrádky aspoň šířka výsuvu + 20 mm, jinak chyba. */
function pulloutsFit(r: { x0: number; x1: number }, list: readonly RailIn[]) {
  const n = list.filter((x) => x.kind === 'pullout').length;
  if (n > 1 && (r.x1 - r.x0) / (n + 1) < PULL_W + 20)
    fail(
      'invalid',
      `${n} výsuvné tyče se do šířky přihrádky ${Math.round(r.x1 - r.x0)} mm nevejdou vedle sebe`,
    );
}

/** Uložené tyče: id doplní, výšku nad podlahou převede na výšku od spodku skříně, pevné hlídá v přihrádce. */
function railsFrom(model: Model, c: Cabinet, path: GridPath, list: readonly RailIn[]): SpaceRail[] {
  const hit = laidSpaces(c).spaces.find((x) => x.path.join() === path.join());
  const r = hit?.rect;
  if (!r)
    fail('invalid', `Přihrádka ${path.map((i) => i + 1).join('.') || '1'} ve skříni není (nebo je dělená)`);
  pulloutsFit(r, list);
  const out: SpaceRail[] = [];
  const given = list.flatMap((x) => (x.id ? [{ id: x.id }] : []));
  const stored = hit?.panel.rails ?? [];
  for (const t of list) {
    const id = t.id && !out.some((x) => x.id === t.id) ? t.id : nextRailId([...out, ...given]);
    // Uložená tyč bez výšky si nechá svou; další nová pevná 900 mm pod nejnižší (dvě řady ramínek).
    const was = t.id ? stored.find((x) => x.id === t.id && x.kind === t.kind)?.z : undefined;
    const fixed = out.filter((x) => x.kind === 'fixed').map((x) => x.z ?? r.z1 - BELOW_TOP);
    const below = fixed.length ? Math.max(r.z0 + RAIL_H, Math.min(...fixed) - 900) : undefined;
    const auto = t.kind === 'fixed' ? (was ?? below) : undefined;
    if (auto !== undefined && was === undefined && (t.z ?? t.floor) === undefined)
      if (auto > Math.min(...fixed) - RAIL_H)
        fail('invalid', 'Další tyč se do přihrádky pod dosavadní nevejde – zadej její výšku nebo ji vynech');
    const z = t.floor !== undefined ? t.floor - c.elevation : (t.z ?? auto);
    if (t.kind === 'fixed' && z !== undefined && (z < r.z0 + RAIL_H / 2 || z > r.z1 - RAIL_H / 2))
      fail(
        'invalid',
        `Tyč ve výšce ${Math.round(z)} mm od spodku skříně je mimo přihrádku (${Math.round(r.z0)}–${Math.round(r.z1)} mm)`,
      );
    const old = t.id ? stored.find((x) => x.id === t.id)?.profile : undefined;
    const profile = railProfile(model, t, old);
    out.push({
      id,
      kind: t.kind,
      ...(t.kind === 'fixed' && z !== undefined && { z: Math.round(z) }),
      ...(profile && { profile }),
    });
  }
  return out;
}

/** Přihrádka s novými tyčemi (prázdný seznam tyče odebere). */
export function setSpaceRails(model: Model, cabinetId: Id, path: GridPath, list: readonly RailIn[]) {
  const rails = railsFrom(model, cabinetOf(model, cabinetId), path, list);
  return change(model, cabinetId, (root) =>
    replaceAt(root, path, (n) => {
      if (n.kind !== 'panel') throw new GridPathError('Tyče má přihrádka, ne dělení');
      const sp = n as CabinetSpace;
      return rails.length ? { ...sp, rails } : (({ rails: _r, ...x }) => x)(sp);
    }),
  );
}

/** Tyč id `rail:<přihrádka>:<tyč>` v nové výšce osy z (od spodku skříně). */
export function moveRail(model: Model, cabinetId: Id, selId: string, z: number) {
  const c = cabinetOf(model, cabinetId);
  const { path, railId } = railRef(selId);
  const sp = laidSpaces(c).spaces.find((x) => x.path.join() === path.join())?.panel;
  const t = sp?.rails?.find((x) => x.id === railId) ?? fail('not-found', `Tyč ${selId} ve skříni není`);
  if (t.kind !== 'fixed') fail('invalid', 'Výsuvná tyč je vždy pod horní deskou přihrádky – výška se nemění');
  return setSpaceRails(
    model,
    cabinetId,
    path,
    (sp?.rails ?? []).map((x) => (x.id === railId ? { ...x, z } : x)),
  );
}

export const cabinetSetRails = defineCommand<{ cabinetId: Id; path: GridPath; rails: RailIn[] }>({
  name: 'cabinet.setRails',
  label: 'Šatní tyče',
  description:
    'Šatní tyče přihrádky path skříně cabinetId (nahradí seznam; [] = bez tyče): kind fixed = pevná oválná ' +
    'tyč přes šířku přihrádky (profileId = profil z knihovny, nebo template = šablona round-25, tube-25, rhs-30x15…), výška osy z od spodku skříně nebo floor nad podlahou (chybí = 60 mm pod ' +
    'horní deskou); pullout = výsuvná kolmo k čelu pod horní deskou, délka podle hloubky po 50 mm ' +
    '(250–550). id tyče (t1…) zachová kóty k ní. Tyče a jejich výšky ukáže cabinet.spaces › rails.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      path: {
        type: 'array',
        items: { type: 'integer', minimum: 0 },
        description: 'cesta k přihrádce ([] = celá skříň; cabinet.spaces ukáže cesty)',
      },
      rails: {
        type: 'array',
        items: S.object(
          {
            id: { type: 'string', description: 'id tyče v přihrádce (t1…); chybí = nové' },
            kind: S.enumOf(RAIL_KINDS, 'fixed pevná / pullout výsuvná'),
            z: S.number('výška osy od spodku skříně (mm)', { minimum: 0 }),
            floor: S.number('výška osy nad podlahou (mm)', { minimum: 0 }),
            profileId: {
              oneOf: [{ type: 'string' }, { type: 'null' }],
              description: 'profil pevné tyče z profile.list; null = ovál 30 × 15; chybí = beze změny',
            },
            template: TEMPLATE_PARAM,
          },
          ['kind'],
        ),
      },
    },
    ['cabinetId', 'path', 'rails'],
  ),
  examples: [
    {
      cabinetId: '<id skříně>',
      path: [0],
      rails: [
        { kind: 'fixed', floor: 1000 },
        { kind: 'fixed', floor: 2000 },
      ],
    },
  ],
  run(model, { cabinetId, path, rails }, ctx) {
    let m = model;
    const list = rails.map(({ template, ...t }) => {
      if (!template || t.profileId) return t;
      const got = pickProfile(m, { template }, ctx);
      m = got.model;
      return { ...t, profileId: got.id };
    });
    return setSpaceRails(m, cabinetId, path, list);
  },
});
